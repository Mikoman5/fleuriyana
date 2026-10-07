import { Capacitor } from '@capacitor/core';
import { useEffect, useId, useState } from 'react';
import { useOrchids } from '../data/hooks';
import { useI18n } from '../i18n/context';
import { useToday } from '../lib/useToday';
import { checkReminderPermission, requestReminderPermission, type PermissionState } from '../reminders/notifier';
import { planReminders } from '../reminders/plan';
import { isTime, saveReminderSettings, useReminderSettings } from '../reminders/settings';
import { reminderBody } from '../reminders/text';

export function RemindersCard() {
  const { t, tp, formatDate } = useI18n();
  const settings = useReminderSettings();
  const orchids = useOrchids();
  const today = useToday();
  const timeId = useId();
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void checkReminderPermission().then((p) => alive && setPermission(p));
    return () => {
      alive = false;
    };
  }, []);

  async function toggle(on: boolean) {
    if (!on) {
      saveReminderSettings({ ...settings, enabled: false });
      return;
    }
    setBusy(true);
    const result = await requestReminderPermission();
    setPermission(result);
    if (result === 'granted') saveReminderSettings({ ...settings, enabled: true });
    setBusy(false);
  }

  const active = settings.enabled && permission === 'granted';
  const next = active && orchids ? planReminders(orchids, today, new Date(), settings.time)[0] : undefined;
  const problem =
    permission === 'denied' ? t('reminders.denied') : permission === 'unsupported' ? t('reminders.unsupported') : null;

  return (
    <div className="card setting-card reminders">
      <label className="switch-row plain-row">
        <span>
          <span className="setting-title">{t('reminders.enable')}</span>
          <span className="hint left">{t('reminders.hint')}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={active}
          disabled={busy || permission === 'unsupported'}
          onChange={(e) => void toggle(e.target.checked)}
        />
      </label>

      {active && (
        <>
          <div className="field">
            <label className="field-label" htmlFor={timeId}>{t('reminders.time')}</label>
            <input
              id={timeId}
              type="time"
              className="input"
              value={settings.time}
              onChange={(e) => isTime(e.target.value) && saveReminderSettings({ ...settings, time: e.target.value })}
            />
          </div>
          <p className="hint left" aria-live="polite">
            {next
              ? t('reminders.next', {
                  when: formatDate(next.at, { weekday: 'long', hour: '2-digit', minute: '2-digit' }),
                  what: reminderBody(tp, next),
                })
              : t('reminders.none')}
          </p>
        </>
      )}

      {problem && (
        <p className="form-error" role="alert">
          {problem}
        </p>
      )}
      {!Capacitor.isNativePlatform() && <p className="hint left">{t('reminders.webNote')}</p>}
    </div>
  );
}
