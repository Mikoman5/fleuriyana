import { LocalNotifications } from '@capacitor/local-notifications';
import type { PlannedReminder } from './plan';

export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

/** Our reminder ids are dates (yyyymmdd); anything else pending isn't ours to cancel. */
const isOurs = (id: number) => id >= 20_000_000 && id < 30_000_000;

function toState(display: string): PermissionState {
  return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
}

export async function checkReminderPermission(): Promise<PermissionState> {
  try {
    return toState((await LocalNotifications.checkPermissions()).display);
  } catch {
    return 'unsupported';
  }
}

export async function requestReminderPermission(): Promise<PermissionState> {
  try {
    return toState((await LocalNotifications.requestPermissions()).display);
  } catch {
    return 'unsupported';
  }
}

export const REMINDER_ROUTE = '/care';

/**
 * Replace our pending reminders with `plan` (empty plan = just cancel).
 * Returns false if notifications are unavailable; never throws.
 */
export async function syncReminders(
  plan: readonly PlannedReminder[],
  text: (r: PlannedReminder) => { title: string; body: string },
): Promise<boolean> {
  try {
    const { notifications } = await LocalNotifications.getPending();
    const ours = notifications.filter((n) => isOurs(n.id));
    if (ours.length > 0) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
    if (plan.length === 0) return true;
    await LocalNotifications.schedule({
      notifications: plan.map((r) => ({
        id: r.id,
        ...text(r),
        schedule: { at: r.at, allowWhileIdle: true },
        // A daily reminder doesn't need minute-exact timing. Exact (the plugin default) would
        // open Android's "Alarms & reminders" settings on every reschedule when not granted,
        // and the app doesn't request that restricted permission at all.
        isExactNotification: false,
        extra: { route: REMINDER_ROUTE },
      })),
    });
    return true;
  } catch {
    return false;
  }
}

/** Open the Care screen when a reminder is tapped. Returns an unsubscribe function. */
export function onReminderTapped(open: (route: string) => void): () => void {
  let removed = false;
  let handle: { remove: () => Promise<void> } | null = null;
  LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const route: unknown = event.notification.extra?.route;
    open(typeof route === 'string' && route.startsWith('/') ? route : REMINDER_ROUTE);
  })
    .then((h) => {
      handle = h;
      if (removed) void h.remove();
    })
    .catch(() => {});
  return () => {
    removed = true;
    void handle?.remove();
  };
}
