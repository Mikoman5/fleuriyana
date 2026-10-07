import type { CareStatus } from '../data/schedule';
import type { I18n } from '../i18n/context';

/** "Not watered yet" / "3 days overdue" / "Due today". */
export function statusText({ t, tp }: Pick<I18n, 't' | 'tp'>, status: CareStatus): string {
  if (status.last === null) return t(status.type === 'water' ? 'care.status.neverWater' : 'care.status.neverFertilize');
  if (status.overdueDays > 0) return tp('care.status.overdue', status.overdueDays);
  return t('care.status.dueToday');
}
