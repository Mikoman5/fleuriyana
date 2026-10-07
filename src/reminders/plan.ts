import { careStatus } from '../data/schedule';
import type { CareType, Orchid } from '../data/types';
import { addDays, type DateKey } from '../lib/dates';

export const PLAN_DAYS = 14;

export type PlannedReminder = {
  /** yyyymmdd: unique per day and fits Android's 32-bit notification id. */
  id: number;
  date: DateKey;
  at: Date;
  water: number;
  fertilize: number;
};

/** How many orchids need `type` on `day` if nothing more is done before then (overdue ones keep counting). */
function dueBy(orchids: readonly Orchid[], type: CareType, day: DateKey, today: DateKey): number {
  return orchids.filter((o) => {
    const status = careStatus(o, type, today);
    return status !== null && status.due <= day;
  }).length;
}

/**
 * The next `days` daily reminders at `time` (local "HH:MM"), skipping days with nothing due
 * and times already past. Rebuilt whenever care is logged, so counts stay current.
 */
export function planReminders(
  orchids: readonly Orchid[],
  today: DateKey,
  now: Date,
  time: string,
  days = PLAN_DAYS,
): PlannedReminder[] {
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const plan: PlannedReminder[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const [y, m, d] = date.split('-').map(Number) as [number, number, number];
    const at = new Date(y, m - 1, d, hh, mm, 0, 0);
    if (at.getTime() <= now.getTime()) continue;
    const water = dueBy(orchids, 'water', date, today);
    const fertilize = dueBy(orchids, 'fertilize', date, today);
    if (water + fertilize === 0) continue;
    plan.push({ id: y * 10_000 + m * 100 + d, date, at, water, fertilize });
  }
  return plan;
}
