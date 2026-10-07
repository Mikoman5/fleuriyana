import { addDays, diffDays, toDateKey, type DateKey } from '../lib/dates';
import { LAST_FIELD } from './care';
import type { CareType, Orchid } from './types';

export type CareStatus = {
  type: CareType;
  interval: number;
  /** Last day it was done, or null if never logged. */
  last: DateKey | null;
  /** Next day it should be done. Never logged → due on the day the orchid was added. */
  due: DateKey;
  /** 0 when due today or later. */
  overdueDays: number;
  doneToday: boolean;
};

type Schedulable = Pick<Orchid, 'waterEveryDays' | 'fertilizeEveryDays' | 'lastWatered' | 'lastFertilized' | 'createdAt'>;

export function intervalFor(orchid: Schedulable, type: CareType): number | null {
  return type === 'water' ? orchid.waterEveryDays : orchid.fertilizeEveryDays;
}

/** null when this orchid has no schedule for `type`. */
export function careStatus(orchid: Schedulable, type: CareType, today: DateKey): CareStatus | null {
  const interval = intervalFor(orchid, type);
  if (interval === null) return null;
  const last = orchid[LAST_FIELD[type]];
  const due = last ? addDays(last, interval) : toDateKey(new Date(orchid.createdAt));
  return {
    type,
    interval,
    last,
    due,
    overdueDays: Math.max(0, diffDays(due, today)),
    doneToday: last === today,
  };
}

/** Needs doing today (including anything overdue) and not done yet. */
export function isDueToday(status: CareStatus | null, today: DateKey): boolean {
  return status !== null && !status.doneToday && status.due <= today;
}

/**
 * Whether care falls on `day` (today or later). For future days we assume whatever is
 * due today gets done today, so an overdue orchid shows up again one interval from now.
 */
export function isScheduledOn(status: CareStatus | null, day: DateKey, today: DateKey): boolean {
  if (status === null || day < today) return false;
  if (day === today) return status.due <= today && !status.doneToday;
  const first = status.due > today ? status.due : addDays(today, status.interval);
  return day >= first && diffDays(first, day) % status.interval === 0;
}
