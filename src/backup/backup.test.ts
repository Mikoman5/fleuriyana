import { Blob as NodeBlob } from 'node:buffer';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { endBloom, startBloom } from '../data/blooms';
import { logCare } from '../data/care';
import { db } from '../data/db';
import { createOrchid } from '../data/orchids';
import { emptyOrchidInput } from '../data/types';
import { fakePhoto } from '../test-utils';
import { createBackup, readBackup, restoreBackup } from './backup';
import { BackupError, DATA_FILE } from './format';

const TODAY = '2026-10-07';

async function seed() {
  const a = await createOrchid({ ...emptyOrchidInput(), name: 'Alpha', genus: 'Cattleya' }, [fakePhoto('a1'), fakePhoto('a2')]);
  const b = await createOrchid({ ...emptyOrchidInput(), name: 'Бета', fertilizeEveryDays: null }, [fakePhoto('b1')]);
  await logCare([a.id, b.id], 'water', '2026-10-01');
  await logCare([a.id], 'water', '2026-10-05');
  await logCare([a.id], 'fertilize', '2026-10-02');
  await startBloom(a.id, { startDate: '2026-08-01', flowers: 9, note: 'first' }, TODAY);
  await endBloom(a.id, '2026-09-01', TODAY);
  await startBloom(b.id, { startDate: '2026-10-03', flowers: null, note: '' }, TODAY);
  return { a, b };
}

async function snapshot() {
  const photos = await db.photos.toArray();
  return {
    orchids: (await db.orchids.toArray()).sort((x, y) => x.number - y.number),
    careEvents: (await db.careEvents.toArray()).sort((x, y) => x.id.localeCompare(y.id)),
    blooms: (await db.blooms.toArray()).sort((x, y) => x.id.localeCompare(y.id)),
    meta: await db.meta.toArray(),
    photos: await Promise.all(
      photos
        .sort((x, y) => x.id.localeCompare(y.id))
        .map(async (p) => ({ id: p.id, orchidId: p.orchidId, full: await p.full.text(), thumb: await p.thumb.text() })),
    ),
  };
}

const clearAll = () => Promise.all([db.orchids.clear(), db.photos.clear(), db.careEvents.clear(), db.blooms.clear(), db.meta.clear()]);

/** Unzip a backup, let `edit` change its JSON or files, zip it again. */
async function tamper(blob: Blob, edit: (data: Record<string, unknown>, files: Record<string, Uint8Array>) => void) {
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const data = JSON.parse(strFromU8(files[DATA_FILE]!));
  edit(data, files);
  files[DATA_FILE] = strToU8(JSON.stringify(data));
  return new NodeBlob([zipSync(files)]) as unknown as Blob;
}

const code = (p: Promise<unknown>) => p.then(() => 'ok', (e: unknown) => (e instanceof BackupError ? e.code : String(e)));

describe('backup round trip', () => {
  it('restores exactly what was backed up, photos included', async () => {
    await seed();
    const before = await snapshot();
    const { blob, fileName, summary } = await createBackup();
    expect(fileName).toMatch(/^fleuriyana-backup-\d{4}-\d{2}-\d{2}\.zip$/);
    expect(summary).toMatchObject({ orchids: 2, photos: 3, careEvents: 4, blooms: 2 });

    await clearAll();
    const parsed = await readBackup(blob);
    expect(parsed.summary).toMatchObject({ orchids: 2, photos: 3, careEvents: 4, blooms: 2 });
    await restoreBackup(parsed);
    expect(await snapshot()).toEqual(before);
  });

  it('replaces whatever was there before', async () => {
    await seed();
    const { blob } = await createBackup();
    await createOrchid({ ...emptyOrchidInput(), name: 'Added after the backup' });
    await restoreBackup(await readBackup(blob));
    expect((await db.orchids.toArray()).map((o) => o.name).sort()).toEqual(['Alpha', 'Бета']);
  });

  it('keeps numbering going after a restore', async () => {
    await seed();
    const { blob } = await createBackup();
    await clearAll();
    await restoreBackup(await readBackup(blob));
    expect((await createOrchid({ ...emptyOrchidInput(), name: 'Next' })).number).toBe(3);
  });

  it('recomputes last-care and in-bloom from the history, ignoring the file', async () => {
    const { a, b } = await seed();
    const { blob } = await createBackup();
    const lying = await tamper(blob, (data) => {
      for (const o of data.orchids as Record<string, unknown>[]) {
        o.lastWatered = '1999-01-01';
        o.bloomingSince = null;
      }
    });
    const parsed = await readBackup(lying);
    expect(parsed.data.orchids.find((o) => o.id === a.id)).toMatchObject({ lastWatered: '2026-10-05', lastFertilized: '2026-10-02', bloomingSince: null });
    expect(parsed.data.orchids.find((o) => o.id === b.id)).toMatchObject({ lastWatered: '2026-10-01', bloomingSince: '2026-10-03' });
  });
});

describe('rejecting bad files', () => {
  it('is not a zip', async () => {
    expect(await code(readBackup(new NodeBlob(['hello']) as unknown as Blob))).toBe('notBackup');
  });

  it('is a zip without our data', async () => {
    expect(await code(readBackup(new NodeBlob([zipSync({ 'x.txt': strToU8('x') })]) as unknown as Blob))).toBe('notBackup');
  });

  it('comes from a newer version of the app', async () => {
    const { blob } = await createBackup();
    expect(await code(readBackup(await tamper(blob, (d) => void (d.format = 2))))).toBe('newerVersion');
  });

  it.each([
    ['a photo image is missing', (_d: Record<string, unknown>, f: Record<string, Uint8Array>) => {
      const key = Object.keys(f).find((k) => k.endsWith('.thumb.jpg'))!;
      delete f[key];
    }],
    ['a care entry points at no orchid', (d: Record<string, unknown>) => {
      (d.careEvents as Record<string, unknown>[])[0]!.orchidId = 'ghost';
    }],
    ['a bad date', (d: Record<string, unknown>) => {
      (d.careEvents as Record<string, unknown>[])[0]!.date = '2026-13-40';
    }],
    ['an orchid with no name', (d: Record<string, unknown>) => {
      (d.orchids as Record<string, unknown>[])[0]!.name = '';
    }],
    ['two open blooms on one orchid', (d: Record<string, unknown>) => {
      const blooms = d.blooms as Record<string, unknown>[];
      const open = blooms.find((x) => x.endDate === null)!;
      blooms.push({ ...open, id: 'second-open' });
    }],
    ['a duplicated orchid', (d: Record<string, unknown>) => {
      const orchids = d.orchids as Record<string, unknown>[];
      orchids.push({ ...orchids[0] });
    }],
  ])('rejects a backup where %s', async (_name, edit) => {
    await seed();
    const { blob } = await createBackup();
    expect(await code(readBackup(await tamper(blob, edit)))).toBe('damaged');
  });
});

describe('restore is all-or-nothing', () => {
  it('leaves the current collection untouched when the restore fails halfway', async () => {
    await seed();
    const { blob } = await createBackup();
    const parsed = await readBackup(blob);
    await createOrchid({ ...emptyOrchidInput(), name: 'Current only' });
    const before = await snapshot();

    const spy = vi.spyOn(db.blooms, 'bulkAdd').mockRejectedValueOnce(new Error('disk full'));
    await expect(restoreBackup(parsed)).rejects.toThrow('disk full');
    spy.mockRestore();

    expect(await snapshot()).toEqual(before);
  });
});
