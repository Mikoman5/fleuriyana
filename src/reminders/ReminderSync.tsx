import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useOrchids } from '../data/hooks';
import { useI18n } from '../i18n/context';
import { useToday } from '../lib/useToday';
import { checkReminderPermission, onReminderTapped, syncReminders } from './notifier';
import { planReminders } from './plan';
import { useReminderSettings } from './settings';
import { reminderBody } from './text';

const SETTLE_MS = 400;

/**
 * Keeps scheduled reminders in step with the collection: re-plans after any change to
 * orchids or care, the settings, the language or the date. Renders nothing.
 */
export function ReminderSync() {
  const settings = useReminderSettings();
  const orchids = useOrchids();
  const today = useToday();
  const { t, tp } = useI18n();
  const navigate = useNavigate();

  useEffect(() => onReminderTapped((route) => navigate(route)), [navigate]);

  useEffect(() => {
    if (orchids === undefined) return;
    let cancelled = false;
    // Wait for a burst of changes (e.g. "Mark all done") to settle, then reschedule once.
    const timer = window.setTimeout(async () => {
      if (!settings.enabled) {
        await syncReminders([], () => ({ title: '', body: '' }));
        return;
      }
      if ((await checkReminderPermission()) !== 'granted' || cancelled) return;
      const plan = planReminders(orchids, today, new Date(), settings.time);
      await syncReminders(plan, (r) => ({ title: t('app.name'), body: reminderBody(tp, r) }));
    }, SETTLE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [orchids, today, settings, t, tp]);

  return null;
}
