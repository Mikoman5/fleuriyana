import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Bloom, CareEvent, Orchid, Photo } from './types';

/** All orchids; `undefined` while loading. Re-renders on any change. */
export function useOrchids(): Orchid[] | undefined {
  return useLiveQuery(() => db.orchids.toArray(), []);
}

/** One orchid; `undefined` while loading, `null` if it doesn't exist. */
export function useOrchid(id: string | undefined): Orchid | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.orchids.get(id)) ?? null) : null), [id]);
}

/** One photo record; `undefined` while loading or missing. */
export function usePhoto(id: string | undefined): Photo | undefined {
  return useLiveQuery(async () => (id ? db.photos.get(id) : undefined), [id]);
}

/** One orchid's blooms, newest first; `undefined` while loading. */
export function useBlooms(orchidId: string): Bloom[] | undefined {
  return useLiveQuery(
    async () => (await db.blooms.where('orchidId').equals(orchidId).toArray()).sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [orchidId],
  );
}

/** Every bloom (a collection has at most a few hundred); for the journal. */
export function useAllBlooms(): Bloom[] | undefined {
  return useLiveQuery(() => db.blooms.toArray(), []);
}

/** The newest `limit` care entries, newest day first, then newest logged first. */
export function useCareEvents(limit: number): CareEvent[] | undefined {
  return useLiveQuery(async () => {
    const events = await db.careEvents.orderBy('date').reverse().limit(limit).toArray();
    return events.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [limit]);
}
