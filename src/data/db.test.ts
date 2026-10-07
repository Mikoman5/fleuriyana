import { Dexie } from 'dexie';
import { describe, expect, it } from 'vitest';
import { OrchidDB } from './db';

describe('database upgrade', () => {
  it('v1 → v2 keeps orchids and adds the care fields', async () => {
    const name = `upgrade-test-${crypto.randomUUID()}`;

    // A phone that installed the app before care schedules existed.
    const v1 = new Dexie(name);
    v1.version(1).stores({ orchids: 'id, number, createdAt', photos: 'id, orchidId', meta: 'key' });
    await v1.table('orchids').add({
      id: 'o1',
      number: 1,
      name: 'Old orchid',
      waterEveryDays: 7,
      photoIds: [],
      createdAt: '2026-10-01T12:00:00.000Z',
    });
    v1.close();

    const v2 = new OrchidDB(name);
    const orchid = await v2.orchids.get('o1');
    expect(orchid).toMatchObject({
      name: 'Old orchid',
      waterEveryDays: 7,
      fertilizeEveryDays: null,
      lastWatered: null,
      lastFertilized: null,
    });
    expect(await v2.careEvents.count()).toBe(0);
    v2.close();
    await Dexie.delete(name);
  });
});
