import { describe, expect, it } from 'vitest';
import { careStatus, isDueToday, isScheduledOn } from './schedule';

const TODAY = '2026-10-07';
const orchid = (over: object = {}) => ({
  waterEveryDays: 7,
  fertilizeEveryDays: 14 as number | null,
  lastWatered: null as string | null,
  lastFertilized: null as string | null,
  // Local noon, so the date is Oct 1 in any time zone the tests run in.
  createdAt: new Date(2026, 9, 1, 12).toISOString(),
  ...over,
});

describe('careStatus', () => {
  it('is due one interval after the last time', () => {
    const s = careStatus(orchid({ lastWatered: '2026-10-05' }), 'water', TODAY);
    expect(s).toMatchObject({ due: '2026-10-12', overdueDays: 0, doneToday: false, last: '2026-10-05' });
  });

  it('counts overdue days', () => {
    const s = careStatus(orchid({ lastWatered: '2026-09-28' }), 'water', TODAY);
    expect(s).toMatchObject({ due: '2026-10-05', overdueDays: 2 });
  });

  it('is due from the day added when never logged', () => {
    const s = careStatus(orchid(), 'water', TODAY);
    expect(s).toMatchObject({ due: '2026-10-01', overdueDays: 6, last: null });
  });

  it('knows when it was done today', () => {
    const s = careStatus(orchid({ lastWatered: TODAY }), 'water', TODAY);
    expect(s).toMatchObject({ due: '2026-10-14', doneToday: true });
    expect(isDueToday(s, TODAY)).toBe(false);
  });

  it('has no status without a schedule', () => {
    expect(careStatus(orchid({ fertilizeEveryDays: null }), 'fertilize', TODAY)).toBeNull();
  });

  it('uses the fertilize fields for fertilizing', () => {
    const s = careStatus(orchid({ lastFertilized: '2026-10-01', lastWatered: TODAY }), 'fertilize', TODAY);
    expect(s).toMatchObject({ due: '2026-10-15', doneToday: false });
  });
});

describe('isDueToday', () => {
  it('includes due today and overdue, not upcoming', () => {
    expect(isDueToday(careStatus(orchid({ lastWatered: '2026-09-30' }), 'water', TODAY), TODAY)).toBe(true);
    expect(isDueToday(careStatus(orchid({ lastWatered: '2026-09-20' }), 'water', TODAY), TODAY)).toBe(true);
    expect(isDueToday(careStatus(orchid({ lastWatered: '2026-10-01' }), 'water', TODAY), TODAY)).toBe(false);
    expect(isDueToday(null, TODAY)).toBe(false);
  });
});

describe('isScheduledOn', () => {
  const days = (status: ReturnType<typeof careStatus>, from: string, count: number) =>
    Array.from({ length: count }, (_, i) => {
      const d = new Date(Date.UTC(2026, 9, 7 + i));
      const key = d.toISOString().slice(0, 10);
      return isScheduledOn(status, key, from) ? key : null;
    }).filter(Boolean);

  it('repeats every interval from the next due day', () => {
    const s = careStatus(orchid({ waterEveryDays: 3, lastWatered: '2026-10-06' }), 'water', TODAY);
    expect(days(s, TODAY, 10)).toEqual(['2026-10-09', '2026-10-12', '2026-10-15']);
  });

  it('assumes overdue care is done today, then repeats', () => {
    const s = careStatus(orchid({ waterEveryDays: 3, lastWatered: '2026-09-20' }), 'water', TODAY);
    expect(days(s, TODAY, 8)).toEqual(['2026-10-07', '2026-10-10', '2026-10-13']);
  });

  it('after being done today, next is one interval later', () => {
    const s = careStatus(orchid({ waterEveryDays: 2, lastWatered: TODAY }), 'water', TODAY);
    expect(days(s, TODAY, 6)).toEqual(['2026-10-09', '2026-10-11']);
  });

  it('never schedules in the past or without a schedule', () => {
    const s = careStatus(orchid({ lastWatered: '2026-09-20' }), 'water', TODAY);
    expect(isScheduledOn(s, '2026-10-06', TODAY)).toBe(false);
    expect(isScheduledOn(null, TODAY, TODAY)).toBe(false);
  });

  it('handles a daily schedule', () => {
    const s = careStatus(orchid({ waterEveryDays: 1, lastWatered: '2026-10-06' }), 'water', TODAY);
    expect(days(s, TODAY, 3)).toEqual(['2026-10-07', '2026-10-08', '2026-10-09']);
  });
});
