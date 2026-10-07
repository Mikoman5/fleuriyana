import { Dexie, type EntityTable } from 'dexie';
import type { Bloom, CareEvent, Orchid, Photo } from './types';

/** Counters that must survive deletes (e.g. the next orchid number). */
type Meta = { key: string; value: number };

export class OrchidDB extends Dexie {
  orchids!: EntityTable<Orchid, 'id'>;
  photos!: EntityTable<Photo, 'id'>;
  meta!: EntityTable<Meta, 'key'>;
  careEvents!: EntityTable<CareEvent, 'id'>;
  blooms!: EntityTable<Bloom, 'id'>;

  constructor(name = 'orchids-for-yana') {
    super(name);
    // Schema changes: add a NEW version(n) block with an upgrade; never edit an old one.
    this.version(1).stores({
      orchids: 'id, number, createdAt',
      photos: 'id, orchidId',
      meta: 'key',
    });
    this.version(2)
      .stores({
        careEvents: 'id, date, orchidId, [orchidId+type+date]',
      })
      .upgrade((tx) =>
        tx
          .table('orchids')
          .toCollection()
          .modify((o: Partial<Orchid>) => {
            o.fertilizeEveryDays ??= null;
            o.lastWatered ??= null;
            o.lastFertilized ??= null;
          }),
      );
    // IndexedDB can't index null, so "open bloom" lives on the orchid (bloomingSince).
    this.version(3)
      .stores({
        blooms: 'id, orchidId, startDate',
      })
      .upgrade((tx) =>
        tx
          .table('orchids')
          .toCollection()
          .modify((o: Partial<Orchid>) => {
            o.bloomingSince ??= null;
          }),
      );
  }
}

export const db = new OrchidDB();

/**
 * Ask the browser not to evict our data when the device is low on space.
 * Best effort: unsupported or refused is fine, the data is still saved.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // ignore
  }
}
