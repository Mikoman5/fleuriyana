import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { db, type OrchidDB } from '../data/db';
import type { Photo } from '../data/types';
import { toDateKey } from '../lib/dates';
import { BACKUP_APP, BACKUP_FORMAT, BackupError, DATA_FILE, photoPath, validateBackup, type BackupData } from './format';

export type BackupSummary = { orchids: number; photos: number; careEvents: number; blooms: number; exportedAt: string };

export const summarize = (d: Pick<BackupData, 'orchids' | 'photos' | 'careEvents' | 'blooms' | 'exportedAt'>): BackupSummary => ({
  orchids: d.orchids.length,
  photos: d.photos.length,
  careEvents: d.careEvents.length,
  blooms: d.blooms.length,
  exportedAt: d.exportedAt,
});

/**
 * How restored images become Blobs. Tests swap this for Node's Blob, because the fake
 * IndexedDB they use can only store Node Blobs; the app always uses the browser's.
 */
export const blobFactory = {
  make: (bytes: Uint8Array, type: string): Blob => new Blob([bytes as BlobPart], { type }),
};

/** Everything in the app as one zip: backup.json + every photo as a JPEG file. */
export async function createBackup(database: OrchidDB = db): Promise<{ blob: Blob; fileName: string; summary: BackupSummary }> {
  const tables = [database.orchids, database.photos, database.careEvents, database.blooms, database.meta];
  const [orchids, photos, careEvents, blooms, meta] = await database.transaction('r', tables, () =>
    Promise.all([
      database.orchids.toArray(),
      database.photos.toArray(),
      database.careEvents.toArray(),
      database.blooms.toArray(),
      database.meta.toArray(),
    ]),
  );

  const now = new Date();
  const data: BackupData = {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: now.toISOString(),
    orchids,
    photos: photos.map((p: Photo) => ({
      id: p.id,
      orchidId: p.orchidId,
      createdAt: p.createdAt,
      fullType: p.full.type || 'image/jpeg',
      thumbType: p.thumb.type || 'image/jpeg',
    })),
    careEvents,
    blooms,
    meta,
  };

  const files: Zippable = { [DATA_FILE]: strToU8(JSON.stringify(data)) };
  for (const p of photos) {
    // JPEGs are already compressed: store them as-is (level 0) — fast and no bigger.
    files[photoPath(p.id, 'full')] = [new Uint8Array(await p.full.arrayBuffer()), { level: 0 }];
    files[photoPath(p.id, 'thumb')] = [new Uint8Array(await p.thumb.arrayBuffer()), { level: 0 }];
  }
  const zipped = zipSync(files, { level: 6 });
  return {
    blob: blobFactory.make(zipped, 'application/zip'),
    fileName: `fleuriyana-backup-${toDateKey(now)}.zip`,
    summary: summarize(data),
  };
}

export type ParsedBackup = { data: BackupData; files: Record<string, Uint8Array>; summary: BackupSummary };

/** Open and fully check a backup file. Nothing is changed. Throws BackupError. */
export async function readBackup(file: Blob): Promise<ParsedBackup> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new BackupError('readFailed');
  }
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new BackupError('notBackup');
  }
  const json = files[DATA_FILE];
  if (!json) throw new BackupError('notBackup');
  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(json));
  } catch {
    throw new BackupError('notBackup');
  }
  const data = validateBackup(raw, (path) => Object.hasOwn(files, path));
  return { data, files, summary: summarize(data) };
}

/**
 * Replace everything in the app with the backup, in ONE transaction: if anything fails,
 * IndexedDB rolls back and the current collection is left exactly as it was.
 */
export async function restoreBackup({ data, files }: ParsedBackup, database: OrchidDB = db): Promise<void> {
  const photos: Photo[] = data.photos.map((p) => ({
    id: p.id,
    orchidId: p.orchidId,
    createdAt: p.createdAt,
    full: blobFactory.make(files[photoPath(p.id, 'full')]!, p.fullType),
    thumb: blobFactory.make(files[photoPath(p.id, 'thumb')]!, p.thumbType),
  }));
  const tables = [database.orchids, database.photos, database.careEvents, database.blooms, database.meta];
  await database.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
    await database.orchids.bulkAdd(data.orchids);
    await database.photos.bulkAdd(photos);
    await database.careEvents.bulkAdd(data.careEvents);
    await database.blooms.bulkAdd(data.blooms);
    await database.meta.bulkAdd(data.meta);
  });
}
