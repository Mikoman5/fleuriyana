import { describe, expect, it } from 'vitest';
import { deleteCareEvent, logCare, undoCare } from './care';
import { db } from './db';
import { createOrchid, deleteOrchid } from './orchids';
import { emptyOrchidInput } from './types';

const add = (name = 'A') => createOrchid({ ...emptyOrchidInput(), name });
const reload = async (id: string) => (await db.orchids.get(id))!;

describe('logCare', () => {
  it('logs and sets the last-done day', async () => {
    const o = await add();
    expect(await logCare([o.id], 'water', '2026-10-07')).toBe(1);
    expect((await reload(o.id)).lastWatered).toBe('2026-10-07');
    expect((await reload(o.id)).lastFertilized).toBeNull();
    expect(await db.careEvents.count()).toBe(1);
  });

  it('ignores a second log on the same day', async () => {
    const o = await add();
    await logCare([o.id], 'water', '2026-10-07');
    expect(await logCare([o.id, o.id], 'water', '2026-10-07')).toBe(0);
    expect(await db.careEvents.count()).toBe(1);
  });

  it('logs several orchids at once and skips unknown ids', async () => {
    const a = await add('A');
    const b = await add('B');
    expect(await logCare([a.id, b.id, 'ghost'], 'fertilize', '2026-10-07')).toBe(2);
    expect((await reload(b.id)).lastFertilized).toBe('2026-10-07');
  });

  it('does not move "last" backwards when logging an older day', async () => {
    const o = await add();
    await logCare([o.id], 'water', '2026-10-07');
    await logCare([o.id], 'water', '2026-10-01');
    expect((await reload(o.id)).lastWatered).toBe('2026-10-07');
  });

  it('rejects a malformed date', async () => {
    const o = await add();
    await expect(logCare([o.id], 'water', '2026-13-01')).rejects.toThrow('Invalid date');
  });
});

describe('undoCare and deleteCareEvent', () => {
  it('undo falls back to the previous time', async () => {
    const o = await add();
    await logCare([o.id], 'water', '2026-10-01');
    await logCare([o.id], 'water', '2026-10-07');
    await undoCare(o.id, 'water', '2026-10-07');
    expect((await reload(o.id)).lastWatered).toBe('2026-10-01');
    await undoCare(o.id, 'water', '2026-10-01');
    expect((await reload(o.id)).lastWatered).toBeNull();
  });

  it('undo only touches that care type', async () => {
    const o = await add();
    await logCare([o.id], 'water', '2026-10-07');
    await logCare([o.id], 'fertilize', '2026-10-07');
    await undoCare(o.id, 'fertilize', '2026-10-07');
    expect((await reload(o.id)).lastWatered).toBe('2026-10-07');
    expect((await reload(o.id)).lastFertilized).toBeNull();
  });

  it('deleting an older entry keeps the latest', async () => {
    const o = await add();
    await logCare([o.id], 'water', '2026-10-01');
    await logCare([o.id], 'water', '2026-10-07');
    const old = await db.careEvents.where('date').equals('2026-10-01').first();
    await deleteCareEvent(old!.id);
    expect((await reload(o.id)).lastWatered).toBe('2026-10-07');
    expect(await db.careEvents.count()).toBe(1);
  });

  it('deleting an orchid deletes its care history', async () => {
    const a = await add('A');
    const b = await add('B');
    await logCare([a.id, b.id], 'water', '2026-10-07');
    await deleteOrchid(a.id);
    expect(await db.careEvents.where('orchidId').equals(a.id).count()).toBe(0);
    expect(await db.careEvents.where('orchidId').equals(b.id).count()).toBe(1);
  });
});
