import { isDateKey, type DateKey } from '../lib/dates';
import { db, type OrchidDB } from './db';
import { FLOWERS_MAX, type Bloom } from './types';

export type BloomErrorCode =
  | 'invalidDate'
  | 'futureDate'
  | 'endBeforeStart'
  | 'invalidFlowers'
  | 'alreadyBlooming'
  | 'notBlooming'
  | 'notFound';

export class BloomError extends Error {
  constructor(readonly code: BloomErrorCode) {
    super(`Bloom: ${code}`);
  }
}

export type NewBloom = { startDate: DateKey; flowers: number | null; note: string };

function checkDate(date: DateKey, today: DateKey): void {
  if (!isDateKey(date)) throw new BloomError('invalidDate');
  if (date > today) throw new BloomError('futureDate');
}

export function validFlowers(flowers: number | null): boolean {
  return flowers === null || (Number.isInteger(flowers) && flowers >= 1 && flowers <= FLOWERS_MAX);
}

async function openBloom(database: OrchidDB, orchidId: string): Promise<Bloom | undefined> {
  return database.blooms
    .where('orchidId')
    .equals(orchidId)
    .filter((b) => b.endDate === null)
    .first();
}

/** Start a bloom. One open bloom per orchid; dates can't be in the future. */
export async function startBloom(
  orchidId: string,
  input: NewBloom,
  today: DateKey,
  database: OrchidDB = db,
): Promise<Bloom> {
  checkDate(input.startDate, today);
  if (!validFlowers(input.flowers)) throw new BloomError('invalidFlowers');

  return database.transaction('rw', database.orchids, database.blooms, async () => {
    if (!(await database.orchids.get(orchidId))) throw new BloomError('notFound');
    if (await openBloom(database, orchidId)) throw new BloomError('alreadyBlooming');
    const bloom: Bloom = {
      id: crypto.randomUUID(),
      orchidId,
      startDate: input.startDate,
      endDate: null,
      flowers: input.flowers,
      note: input.note.trim(),
      createdAt: new Date().toISOString(),
    };
    await database.blooms.add(bloom);
    await database.orchids.update(orchidId, (o) => {
      o.bloomingSince = input.startDate;
    });
    return bloom;
  });
}

/** Close the open bloom on `endDate` (not before it started, not in the future). */
export async function endBloom(
  orchidId: string,
  endDate: DateKey,
  today: DateKey,
  database: OrchidDB = db,
): Promise<Bloom> {
  checkDate(endDate, today);
  return database.transaction('rw', database.orchids, database.blooms, async () => {
    const open = await openBloom(database, orchidId);
    if (!open) throw new BloomError('notBlooming');
    if (endDate < open.startDate) throw new BloomError('endBeforeStart');
    const ended: Bloom = { ...open, endDate };
    await database.blooms.put(ended);
    await database.orchids.update(orchidId, (o) => {
      o.bloomingSince = null;
    });
    return ended;
  });
}

/** Remove a bloom from history (fixes a mistake); the orchid's "in bloom" state follows. */
export async function deleteBloom(bloomId: string, database: OrchidDB = db): Promise<void> {
  await database.transaction('rw', database.orchids, database.blooms, async () => {
    const bloom = await database.blooms.get(bloomId);
    if (!bloom) return;
    await database.blooms.delete(bloomId);
    const open = await openBloom(database, bloom.orchidId);
    await database.orchids.update(bloom.orchidId, (o) => {
      o.bloomingSince = open?.startDate ?? null;
    });
  });
}
