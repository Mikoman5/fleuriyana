import { Dexie } from 'dexie';
import { describe, expect, it } from 'vitest';
import { BloomError, deleteBloom, endBloom, startBloom } from './blooms';
import { OrchidDB, db } from './db';
import { createOrchid, deleteOrchid } from './orchids';
import { emptyOrchidInput } from './types';

const TODAY = '2026-10-07';
const add = () => createOrchid({ ...emptyOrchidInput(), name: 'Bloomer' });
const since = async (id: string) => (await db.orchids.get(id))?.bloomingSince;
const start = (id: string, startDate = '2026-10-01', flowers: number | null = null) =>
  startBloom(id, { startDate, flowers, note: '  pink  ' }, TODAY);
const code = (p: Promise<unknown>) => p.then(() => 'ok', (e: BloomError) => e.code);

describe('startBloom', () => {
  it('opens a bloom and marks the orchid in bloom', async () => {
    const o = await add();
    const b = await start(o.id, '2026-10-01', 12);
    expect(b).toMatchObject({ startDate: '2026-10-01', endDate: null, flowers: 12, note: 'pink' });
    expect(await since(o.id)).toBe('2026-10-01');
  });

  it('allows only one open bloom', async () => {
    const o = await add();
    await start(o.id);
    expect(await code(start(o.id, '2026-10-05'))).toBe('alreadyBlooming');
    expect(await db.blooms.count()).toBe(1);
  });

  it.each([
    ['2026-10-08', null, 'futureDate'],
    ['2026-02-30', null, 'invalidDate'],
    ['2026-10-01', 0, 'invalidFlowers'],
    ['2026-10-01', 1000, 'invalidFlowers'],
    ['2026-10-01', 2.5, 'invalidFlowers'],
  ])('rejects start %s with %s flowers (%s)', async (date, flowers, expected) => {
    const o = await add();
    expect(await code(start(o.id, date, flowers))).toBe(expected);
    expect(await since(o.id)).toBeNull();
  });

  it('rejects an unknown orchid', async () => {
    expect(await code(start('ghost'))).toBe('notFound');
  });
});

describe('endBloom', () => {
  it('closes the open bloom and clears "in bloom"', async () => {
    const o = await add();
    await start(o.id, '2026-09-01');
    const ended = await endBloom(o.id, '2026-10-05', TODAY);
    expect(ended.endDate).toBe('2026-10-05');
    expect(await since(o.id)).toBeNull();
  });

  it('allows ending on the start day', async () => {
    const o = await add();
    await start(o.id, '2026-10-07');
    expect((await endBloom(o.id, '2026-10-07', TODAY)).endDate).toBe('2026-10-07');
  });

  it('refuses an end before the start, in the future, or with nothing open', async () => {
    const o = await add();
    expect(await code(endBloom(o.id, TODAY, TODAY))).toBe('notBlooming');
    await start(o.id, '2026-10-03');
    expect(await code(endBloom(o.id, '2026-10-02', TODAY))).toBe('endBeforeStart');
    expect(await code(endBloom(o.id, '2026-10-08', TODAY))).toBe('futureDate');
    expect(await since(o.id)).toBe('2026-10-03');
  });

  it('a new bloom can start after the last one ended', async () => {
    const o = await add();
    await start(o.id, '2026-08-01');
    await endBloom(o.id, '2026-09-01', TODAY);
    await start(o.id, '2026-10-01');
    expect(await db.blooms.where('orchidId').equals(o.id).count()).toBe(2);
    expect(await since(o.id)).toBe('2026-10-01');
  });
});

describe('deleteBloom', () => {
  it('deleting the open bloom clears "in bloom"', async () => {
    const o = await add();
    const b = await start(o.id);
    await deleteBloom(b.id);
    expect(await since(o.id)).toBeNull();
  });

  it('deleting a past bloom keeps the open one', async () => {
    const o = await add();
    const old = await start(o.id, '2026-08-01');
    await endBloom(o.id, '2026-09-01', TODAY);
    await start(o.id, '2026-10-01');
    await deleteBloom(old.id);
    expect(await since(o.id)).toBe('2026-10-01');
    expect(await db.blooms.count()).toBe(1);
  });

  it('deleting the orchid deletes its blooms', async () => {
    const o = await add();
    await start(o.id);
    await deleteOrchid(o.id);
    expect(await db.blooms.count()).toBe(0);
  });
});

describe('database upgrade v2 → v3', () => {
  it('adds bloomingSince to existing orchids', async () => {
    const name = `bloom-upgrade-${crypto.randomUUID()}`;
    const v2 = new Dexie(name);
    v2.version(1).stores({ orchids: 'id, number, createdAt', photos: 'id, orchidId', meta: 'key' });
    v2.version(2).stores({ careEvents: 'id, date, orchidId, [orchidId+type+date]' });
    await v2.table('orchids').add({ id: 'o1', number: 1, name: 'Old', lastWatered: '2026-10-01' });
    v2.close();

    const v3 = new OrchidDB(name);
    expect(await v3.orchids.get('o1')).toMatchObject({ name: 'Old', lastWatered: '2026-10-01', bloomingSince: null });
    v3.close();
    await Dexie.delete(name);
  });
});
