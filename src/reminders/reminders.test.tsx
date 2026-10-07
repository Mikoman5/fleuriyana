import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { logCare } from '../data/care';
import { createOrchid } from '../data/orchids';
import { emptyOrchidInput } from '../data/types';
import { addDays, toDateKey } from '../lib/dates';
import { fake } from '../test-fakes/localNotifications';
import { renderApp } from '../test-utils';
import { syncReminders } from './notifier';
import { REMINDER_STORAGE_KEY, readReminderSettings, saveReminderSettings } from './settings';

const add = (name: string) => createOrchid({ ...emptyOrchidInput(), name, fertilizeEveryDays: null });

describe('reminder settings', () => {
  it('defaults to off at 09:00, and survives corrupt storage', () => {
    expect(readReminderSettings()).toEqual({ enabled: false, time: '09:00' });
    window.localStorage.setItem(REMINDER_STORAGE_KEY, '{nope');
    expect(readReminderSettings()).toEqual({ enabled: false, time: '09:00' });
    window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify({ enabled: true, time: '25:00' }));
    expect(readReminderSettings()).toEqual({ enabled: true, time: '09:00' });
  });
});

describe('syncReminders', () => {
  it('replaces only our own pending reminders', async () => {
    fake.pending = [
      { id: 20261001, title: 'old', body: '' },
      { id: 42, title: 'not ours', body: '' },
    ];
    const at = new Date(2026, 9, 8, 9);
    await syncReminders([{ id: 20261008, date: '2026-10-08', at, water: 2, fertilize: 0 }], () => ({ title: 'T', body: 'B' }));
    expect(fake.pending.map((p) => p.id).sort((a, b) => a - b)).toEqual([42, 20261008]);
    expect(fake.pending.find((p) => p.id === 20261008)).toMatchObject({
      title: 'T',
      body: 'B',
      schedule: { at, allowWhileIdle: true },
      // Never exact: exact would pop Android's alarm settings and needs a restricted permission.
      isExactNotification: false,
    });
  });

  it('reports failure instead of throwing when notifications are unavailable', async () => {
    fake.unsupported = true;
    const ok = await syncReminders([{ id: 20261008, date: '2026-10-08', at: new Date(), water: 1, fertilize: 0 }], () => ({
      title: '',
      body: '',
    }));
    expect(ok).toBe(false);
  });
});

describe('reminders on the More screen', () => {
  it('turning on asks permission, then schedules a reminder with the right text', async () => {
    await add('Thirsty');
    await add('Also thirsty');
    const user = userEvent.setup();
    renderApp('/more');
    await user.click(await screen.findByRole('switch', { name: /Daily care reminder/ }));

    expect(await screen.findByLabelText('Remind me at')).toHaveValue('09:00');
    expect(screen.getByText(/Next reminder: .* — 2 orchids need water/)).toBeInTheDocument();
    await waitFor(() => expect(fake.pending.length).toBeGreaterThan(0));
    expect(fake.pending[0]).toMatchObject({ title: 'Fleuriyana', body: '2 orchids need water' });
    expect(readReminderSettings().enabled).toBe(true);
  });

  it('stays off and explains when permission is refused', async () => {
    fake.answer = 'denied';
    const user = userEvent.setup();
    renderApp('/more');
    await user.click(await screen.findByRole('switch', { name: /Daily care reminder/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Notifications are blocked');
    expect(screen.getByRole('switch', { name: /Daily care reminder/ })).not.toBeChecked();
    expect(readReminderSettings().enabled).toBe(false);
    expect(fake.scheduleCalls).toBe(0);
  });

  it('reschedules after care is logged, and cancels when turned off', async () => {
    const o = await add('Only one'); // never watered → due now; waters every 7 days
    fake.permission = 'granted';
    saveReminderSettings({ enabled: true, time: '09:00' });
    const user = userEvent.setup();
    renderApp('/more');
    const today = toDateKey(new Date());
    const idOf = (key: string) => Number(key.replace(/-/g, ''));
    const earliest = () => Math.min(...fake.pending.map((p) => p.id));

    // Due now → the first reminder is today or (if 09:00 has passed) tomorrow.
    await waitFor(() => expect(fake.pending.length).toBeGreaterThan(0), { timeout: 3000 });
    expect(earliest()).toBeLessThanOrEqual(idOf(addDays(today, 1)));

    // Watered today → nothing due for 7 days, so the plan now starts a week out.
    await logCare([o.id], 'water', today);
    await waitFor(() => expect(earliest()).toBe(idOf(addDays(today, 7))), { timeout: 3000 });

    await user.click(screen.getByRole('switch', { name: /Daily care reminder/ }));
    await waitFor(() => expect(fake.pending).toHaveLength(0), { timeout: 3000 });
  });

  it('notes the browser limitation', async () => {
    renderApp('/more');
    expect(await screen.findByText(/only appear while the app is open/)).toBeInTheDocument();
  });
});
