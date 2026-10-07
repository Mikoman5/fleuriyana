import { db, requestPersistentStorage, type OrchidDB } from './db';
import {
  GROWING,
  LIGHTS,
  MAX_PHOTOS,
  NAME_MAX,
  TEMPERATURES,
  WATER_DAYS_MAX,
  WATER_DAYS_MIN,
  FEED_DAYS_MAX,
  FEED_DAYS_MIN,
  type NewPhoto,
  type Orchid,
  type OrchidInput,
} from './types';

export type ValidationError =
  | 'nameRequired'
  | 'nameTooLong'
  | 'waterDays'
  | 'feedDays'
  | 'tooManyPhotos'
  | 'invalidValue';

export class OrchidValidationError extends Error {
  constructor(readonly code: ValidationError) {
    super(`Invalid orchid: ${code}`);
  }
}

/** Trim text fields and reject anything the form should never have produced. */
export function cleanInput(input: OrchidInput): OrchidInput {
  const cleaned: OrchidInput = {
    ...input,
    name: input.name.trim(),
    genus: input.genus.trim(),
    species: input.species.trim(),
    location: input.location.trim(),
    notes: input.notes.trim(),
  };
  const error = validateInput(cleaned);
  if (error) throw new OrchidValidationError(error);
  return cleaned;
}

export function validateInput(input: OrchidInput): ValidationError | null {
  const name = input.name.trim();
  if (!name) return 'nameRequired';
  if (name.length > NAME_MAX) return 'nameTooLong';
  if (
    !Number.isInteger(input.waterEveryDays) ||
    input.waterEveryDays < WATER_DAYS_MIN ||
    input.waterEveryDays > WATER_DAYS_MAX
  ) {
    return 'waterDays';
  }
  if (
    input.fertilizeEveryDays !== null &&
    (!Number.isInteger(input.fertilizeEveryDays) ||
      input.fertilizeEveryDays < FEED_DAYS_MIN ||
      input.fertilizeEveryDays > FEED_DAYS_MAX)
  ) {
    return 'feedDays';
  }
  if (
    !GROWING.includes(input.growing) ||
    (input.temperature !== null && !TEMPERATURES.includes(input.temperature)) ||
    (input.light !== null && !LIGHTS.includes(input.light))
  ) {
    return 'invalidValue';
  }
  return null;
}

/** Reserve the next collection number. Must run inside a transaction that includes `meta`. */
async function nextNumber(database: OrchidDB): Promise<number> {
  const counter = await database.meta.get('nextNumber');
  const highest = (await database.orchids.orderBy('number').last())?.number ?? 0;
  const next = Math.max(counter?.value ?? 1, highest + 1);
  await database.meta.put({ key: 'nextNumber', value: next + 1 });
  return next;
}

function photoRecords(orchidId: string, photos: readonly NewPhoto[], now: string) {
  return photos.map((p) => ({ id: crypto.randomUUID(), orchidId, full: p.full, thumb: p.thumb, createdAt: now }));
}

export async function createOrchid(
  input: OrchidInput,
  photos: readonly NewPhoto[] = [],
  database: OrchidDB = db,
): Promise<Orchid> {
  const cleaned = cleanInput(input);
  if (photos.length > MAX_PHOTOS) throw new OrchidValidationError('tooManyPhotos');

  const orchid = await database.transaction('rw', database.orchids, database.photos, database.meta, async () => {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const records = photoRecords(id, photos, now);
    const created: Orchid = {
      ...cleaned,
      id,
      number: await nextNumber(database),
      lastWatered: null,
      lastFertilized: null,
      bloomingSince: null,
      photoIds: records.map((r) => r.id),
      createdAt: now,
      updatedAt: now,
    };
    await database.photos.bulkAdd(records);
    await database.orchids.add(created);
    return created;
  });

  void requestPersistentStorage();
  return orchid;
}

/**
 * The photo list as the edit form leaves it, in display order:
 * existing photos by id, new ones as processed blobs.
 */
export type PhotoSlot = { kind: 'existing'; id: string } | { kind: 'new'; photo: NewPhoto };

export async function updateOrchid(
  id: string,
  input: OrchidInput,
  photos: readonly PhotoSlot[],
  database: OrchidDB = db,
): Promise<Orchid> {
  const cleaned = cleanInput(input);
  if (photos.length > MAX_PHOTOS) throw new OrchidValidationError('tooManyPhotos');

  return database.transaction('rw', database.orchids, database.photos, async () => {
    const current = await database.orchids.get(id);
    if (!current) throw new Error(`Orchid ${id} not found`);

    const now = new Date().toISOString();
    const kept = new Set(current.photoIds);
    const newRecords: Awaited<ReturnType<typeof photoRecords>> = [];
    const photoIds: string[] = [];

    for (const slot of photos) {
      if (slot.kind === 'existing') {
        // Ignore ids that don't belong to this orchid rather than adopting someone else's photo.
        if (kept.has(slot.id) && !photoIds.includes(slot.id)) photoIds.push(slot.id);
      } else {
        const [record] = photoRecords(id, [slot.photo], now);
        if (record) {
          newRecords.push(record);
          photoIds.push(record.id);
        }
      }
    }

    const removed = current.photoIds.filter((pid) => !photoIds.includes(pid));
    const updated: Orchid = { ...current, ...cleaned, photoIds, updatedAt: now };

    await database.photos.bulkDelete(removed);
    await database.photos.bulkAdd(newRecords);
    await database.orchids.put(updated);
    return updated;
  });
}

export async function deleteOrchid(id: string, database: OrchidDB = db): Promise<void> {
  await database.transaction('rw', [database.orchids, database.photos, database.careEvents, database.blooms], async () => {
    await database.photos.where('orchidId').equals(id).delete();
    await database.careEvents.where('orchidId').equals(id).delete();
    await database.blooms.where('orchidId').equals(id).delete();
    await database.orchids.delete(id);
  });
}

/** Distinct genera, ignoring case and blanks. */
export function countGenera(orchids: readonly Pick<Orchid, 'genus'>[]): number {
  return new Set(orchids.map((o) => o.genus.trim().toLocaleLowerCase()).filter(Boolean)).size;
}
