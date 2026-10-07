import { describe, expect, it } from 'vitest';
import { emptyOrchidInput, type Orchid } from '../data/types';
import { planReminders } from './plan';

const TODAY = '2026-10-07';
let n = 0;
const orchid = (over: Partial<Orchid> = {}): Orchid => ({
  ...emptyOrchidInput(),
  id: String(++n),
  number: n,
  name: 'x',
  photoIds: [],
  lastWatered: null,
  lastFertilized: null,
  bloomingSince: null,
  createdAt: new Date(2026, 9, 1, 12).toISOString(),
  updatedAt: '',
  ...over,
});
const at = (h: number, m = 0) => new Date(2026, 9, 7, h, m);

describe('planReminders', () => {
  it('reminds today when something is due and the time is still ahead', () => {
    const plan = planReminders([orchid({ fertilizeEveryDays: null })], TODAY, at(8), '09:00');
    expect(plan[0]).toMatchObject({ id: 20261007, date: TODAY, water: 1, fertilize: 0 });
    expect(plan[0]?.at).toEqual(new Date(2026, 9, 7, 9, 0));
  });

  it('skips today once the time has passed', () => {
    const plan = planReminders([orchid({ fertilizeEveryDays: null })], TODAY, at(9, 0), '09:00');
    expect(plan[0]?.date).toBe('2026-10-08');
  });

  it('skips days with nothing due and starts when the next care is due', () => {
    const o = orchid({ lastWatered: TODAY, lastFertilized: TODAY, waterEveryDays: 3, fertilizeEveryDays: 5 });
    const plan = planReminders([o], TODAY, at(8), '09:00');
    expect(plan[0]).toMatchObject({ date: '2026-10-10', water: 1, fertilize: 0 });
    expect(plan[1]).toMatchObject({ date: '2026-10-11', water: 1, fertilize: 0 }); // still not done → still due
    expect(plan.find((r) => r.date === '2026-10-12')).toMatchObject({ water: 1, fertilize: 1 });
  });

  it('keeps counting orchids that stay undone', () => {
    const a = orchid({ lastWatered: '2026-10-06', waterEveryDays: 2, fertilizeEveryDays: null }); // due Oct 8
    const b = orchid({ lastWatered: '2026-10-06', waterEveryDays: 3, fertilizeEveryDays: null }); // due Oct 9
    const plan = planReminders([a, b], TODAY, at(8), '09:00');
    expect(plan.slice(0, 2).map((r) => [r.date, r.water])).toEqual([
      ['2026-10-08', 1],
      ['2026-10-09', 2],
    ]);
  });

  it('plans at most 14 days and nothing for an empty collection', () => {
    expect(planReminders([orchid()], TODAY, at(8), '09:00')).toHaveLength(14);
    expect(planReminders([], TODAY, at(8), '09:00')).toEqual([]);
  });

  it('uses local wall-clock time across a daylight-saving change', () => {
    // Montréal falls back on Nov 1, 2026; the reminder must still say 09:00 local.
    const plan = planReminders([orchid({ fertilizeEveryDays: null })], '2026-10-30', new Date(2026, 9, 30, 8), '09:00');
    const nov2 = plan.find((r) => r.date === '2026-11-02');
    expect(nov2?.at.getHours()).toBe(9);
    expect(nov2?.id).toBe(20261102);
  });
});
