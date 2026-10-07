import { validFlowers } from '../data/blooms';
import { validateInput } from '../data/orchids';
import {
  CARE_TYPES,
  type Bloom,
  type CareEvent,
  type Orchid,
  type OrchidInput,
} from '../data/types';
import { isDateKey } from '../lib/dates';

export const BACKUP_APP = 'orchids-for-yana';
export const BACKUP_FORMAT = 1;
export const DATA_FILE = 'backup.json';
export const photoPath = (id: string, size: 'full' | 'thumb') => `photos/${id}.${size}.jpg`;

export type PhotoMeta = { id: string; orchidId: string; createdAt: string; fullType: string; thumbType: string };
export type MetaRow = { key: string; value: number };

export type BackupData = {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  orchids: Orchid[];
  photos: PhotoMeta[];
  careEvents: CareEvent[];
  blooms: Bloom[];
  meta: MetaRow[];
};

export type BackupErrorCode = 'notBackup' | 'newerVersion' | 'damaged' | 'readFailed';

export class BackupError extends Error {
  constructor(
    readonly code: BackupErrorCode,
    detail = '',
  ) {
    super(`Backup ${code}${detail ? `: ${detail}` : ''}`);
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isId = (v: unknown): v is string => isStr(v) && v.length > 0 && v.length <= 100;
const isDateOrNull = (v: unknown) => v === null || isDateKey(v);

function damaged(what: string): never {
  throw new BackupError('damaged', what);
}

function checkOrchid(raw: unknown): Orchid {
  if (!isObj(raw) || !isId(raw.id)) damaged('orchid id');
  const o = raw as unknown as Orchid;
  const input: OrchidInput = {
    name: o.name,
    genus: o.genus,
    species: o.species,
    location: o.location,
    growing: o.growing,
    temperature: o.temperature,
    light: o.light,
    fragrant: o.fragrant,
    waterEveryDays: o.waterEveryDays,
    fertilizeEveryDays: o.fertilizeEveryDays,
    notes: o.notes,
  };
  if (
    ![input.name, input.genus, input.species, input.location, input.notes].every(isStr) ||
    typeof input.fragrant !== 'boolean' ||
    validateInput(input) !== null
  ) {
    damaged(`orchid ${o.id} fields`);
  }
  if (!Number.isInteger(o.number) || o.number < 1) damaged(`orchid ${o.id} number`);
  if (!Array.isArray(o.photoIds) || !o.photoIds.every(isId)) damaged(`orchid ${o.id} photos`);
  if (!isStr(o.createdAt) || Number.isNaN(Date.parse(o.createdAt)) || !isStr(o.updatedAt)) damaged(`orchid ${o.id} dates`);
  return {
    ...input,
    id: o.id,
    number: o.number,
    photoIds: [...o.photoIds],
    // Recomputed from the history below; never trusted from the file.
    lastWatered: null,
    lastFertilized: null,
    bloomingSince: null,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

function checkPhoto(raw: unknown): PhotoMeta {
  if (!isObj(raw) || !isId(raw.id) || !isId(raw.orchidId) || !isStr(raw.createdAt)) damaged('photo');
  const fullType = isStr(raw.fullType) ? raw.fullType : 'image/jpeg';
  const thumbType = isStr(raw.thumbType) ? raw.thumbType : 'image/jpeg';
  return { id: raw.id as string, orchidId: raw.orchidId as string, createdAt: raw.createdAt as string, fullType, thumbType };
}

function checkCareEvent(raw: unknown): CareEvent {
  if (
    !isObj(raw) ||
    !isId(raw.id) ||
    !isId(raw.orchidId) ||
    !CARE_TYPES.includes(raw.type as never) ||
    !isDateKey(raw.date) ||
    !isStr(raw.createdAt)
  ) {
    damaged('care entry');
  }
  const e = raw as unknown as CareEvent;
  return { id: e.id, orchidId: e.orchidId, type: e.type, date: e.date, createdAt: e.createdAt };
}

function checkBloom(raw: unknown): Bloom {
  if (!isObj(raw) || !isId(raw.id) || !isId(raw.orchidId) || !isDateKey(raw.startDate) || !isDateOrNull(raw.endDate)) {
    damaged('bloom');
  }
  const b = raw as unknown as Bloom;
  if (b.endDate !== null && b.endDate < b.startDate) damaged(`bloom ${b.id} ends before it starts`);
  if (!validFlowers(b.flowers ?? null) || !isStr(b.note) || !isStr(b.createdAt)) damaged(`bloom ${b.id}`);
  return { id: b.id, orchidId: b.orchidId, startDate: b.startDate, endDate: b.endDate, flowers: b.flowers ?? null, note: b.note, createdAt: b.createdAt };
}

function unique(ids: string[], what: string) {
  if (new Set(ids).size !== ids.length) damaged(`duplicate ${what} id`);
}

/**
 * Check a parsed backup.json in full and return a consistent copy, or throw BackupError.
 * `hasFile(path)` says whether the zip contains a file; every photo must have both images.
 */
export function validateBackup(raw: unknown, hasFile: (path: string) => boolean): BackupData {
  if (!isObj(raw) || raw.app !== BACKUP_APP) throw new BackupError('notBackup');
  if (typeof raw.format !== 'number' || !Number.isInteger(raw.format)) throw new BackupError('notBackup');
  if (raw.format > BACKUP_FORMAT) throw new BackupError('newerVersion');
  for (const key of ['orchids', 'photos', 'careEvents', 'blooms', 'meta'] as const) {
    if (!Array.isArray(raw[key])) damaged(`${key} list`);
  }

  const orchids = (raw.orchids as unknown[]).map(checkOrchid);
  const photos = (raw.photos as unknown[]).map(checkPhoto);
  const careEvents = (raw.careEvents as unknown[]).map(checkCareEvent);
  const blooms = (raw.blooms as unknown[]).map(checkBloom);
  const meta = (raw.meta as unknown[]).map((m) => {
    if (!isObj(m) || !isStr(m.key) || typeof m.value !== 'number' || !Number.isFinite(m.value)) damaged('meta');
    return { key: m.key as string, value: m.value as number };
  });

  unique(orchids.map((o) => o.id), 'orchid');
  unique(photos.map((p) => p.id), 'photo');
  unique(careEvents.map((e) => e.id), 'care');
  unique(blooms.map((b) => b.id), 'bloom');
  if (new Set(orchids.map((o) => o.number)).size !== orchids.length) damaged('duplicate orchid number');

  const byId = new Map(orchids.map((o) => [o.id, o]));
  const photoOwner = new Map(photos.map((p) => [p.id, p.orchidId]));
  for (const p of photos) {
    if (!byId.has(p.orchidId)) damaged(`photo ${p.id} has no orchid`);
    if (!hasFile(photoPath(p.id, 'full')) || !hasFile(photoPath(p.id, 'thumb'))) damaged(`photo ${p.id} image missing`);
  }
  for (const o of orchids) {
    unique(o.photoIds, `photo in orchid ${o.id}`);
    for (const pid of o.photoIds) if (photoOwner.get(pid) !== o.id) damaged(`orchid ${o.id} photo ${pid}`);
  }

  // Rebuild the derived fields from the history, so the restored collection is consistent.
  for (const e of careEvents) {
    const o = byId.get(e.orchidId) ?? damaged(`care entry ${e.id} has no orchid`);
    const field = e.type === 'water' ? 'lastWatered' : 'lastFertilized';
    const current = o[field];
    if (current === null || e.date > current) o[field] = e.date;
  }
  for (const b of blooms) {
    const o = byId.get(b.orchidId) ?? damaged(`bloom ${b.id} has no orchid`);
    if (b.endDate === null) {
      if (o.bloomingSince !== null) damaged(`orchid ${o.id} has two open blooms`);
      o.bloomingSince = b.startDate;
    }
  }

  return {
    app: BACKUP_APP,
    format: raw.format,
    exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : '',
    orchids,
    photos,
    careEvents,
    blooms,
    meta,
  };
}
