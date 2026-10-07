import { Dexie } from 'dexie';
import { isDateKey, type DateKey } from '../lib/dates';
import { db, type OrchidDB } from './db';
import type { CareType, Orchid } from './types';

export const LAST_FIELD = {
  water: 'lastWatered',
  fertilize: 'lastFertilized',
} as const satisfies Record<CareType, keyof Orchid>;

function sameDay(database: OrchidDB, orchidId: string, type: CareType, date: DateKey) {
  return database.careEvents.where('[orchidId+type+date]').equals([orchidId, type, date]);
}

async function latestDate(database: OrchidDB, orchidId: string, type: CareType): Promise<DateKey | null> {
  const last = await database.careEvents
    .where('[orchidId+type+date]')
    .between([orchidId, type, Dexie.minKey], [orchidId, type, Dexie.maxKey])
    .last();
  return last?.date ?? null;
}

function setLast(database: OrchidDB, orchidId: string, type: CareType, date: DateKey | null) {
  return database.orchids.update(orchidId, (orchid) => {
    orchid[LAST_FIELD[type]] = date;
  });
}

/** Re-derive the orchid's "last done" day from the log. Call inside a rw transaction. */
async function refreshLast(database: OrchidDB, orchidId: string, type: CareType): Promise<void> {
  if (!(await database.orchids.get(orchidId))) return;
  await setLast(database, orchidId, type, await latestDate(database, orchidId, type));
}

/**
 * Log care for one or more orchids on `date`. Logging the same thing twice on the same
 * day is a no-op, so a double tap can't double-count. Returns how many were newly logged.
 */
export async function logCare(
  orchidIds: readonly string[],
  type: CareType,
  date: DateKey,
  database: OrchidDB = db,
): Promise<number> {
  if (!isDateKey(date)) throw new Error(`Invalid date: ${date}`);
  return database.transaction('rw', database.orchids, database.careEvents, async () => {
    let added = 0;
    for (const orchidId of new Set(orchidIds)) {
      const orchid = await database.orchids.get(orchidId);
      if (!orchid) continue;
      if ((await sameDay(database, orchidId, type, date).count()) > 0) continue;
      await database.careEvents.add({
        id: crypto.randomUUID(),
        orchidId,
        type,
        date,
        createdAt: new Date().toISOString(),
      });
      const last = orchid[LAST_FIELD[type]];
      if (last === null || date > last) {
        await setLast(database, orchidId, type, date);
      }
      added += 1;
    }
    return added;
  });
}

/** Take back care logged on `date` (e.g. tapped by mistake). */
export async function undoCare(orchidId: string, type: CareType, date: DateKey, database: OrchidDB = db): Promise<void> {
  await database.transaction('rw', database.orchids, database.careEvents, async () => {
    await sameDay(database, orchidId, type, date).delete();
    await refreshLast(database, orchidId, type);
  });
}

/** Remove one journal entry and recalculate that orchid's schedule. */
export async function deleteCareEvent(eventId: string, database: OrchidDB = db): Promise<void> {
  await database.transaction('rw', database.orchids, database.careEvents, async () => {
    const event = await database.careEvents.get(eventId);
    if (!event) return;
    await database.careEvents.delete(eventId);
    await refreshLast(database, event.orchidId, event.type);
  });
}
