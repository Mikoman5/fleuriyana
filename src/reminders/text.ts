import type { I18n } from '../i18n/context';
import type { PlannedReminder } from './plan';

/** "3 orchids need water · 1 needs fertilizer" */
export function reminderBody(tp: I18n['tp'], r: Pick<PlannedReminder, 'water' | 'fertilize'>): string {
  return [r.water > 0 && tp('home.todo.water', r.water), r.fertilize > 0 && tp('home.todo.fertilize', r.fertilize)]
    .filter(Boolean)
    .join(' · ');
}
