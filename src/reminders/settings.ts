import { useSyncExternalStore } from 'react';
import { readSetting, writeSetting } from '../lib/storage';

export type ReminderSettings = { enabled: boolean; time: string };

export const REMINDER_STORAGE_KEY = 'ofy.reminders';
export const DEFAULT_REMINDERS: ReminderSettings = { enabled: false, time: '09:00' };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isTime = (value: unknown): value is string => typeof value === 'string' && TIME.test(value);

/** Saved settings, falling back field by field to defaults for anything missing or corrupt. */
export function readReminderSettings(): ReminderSettings {
  try {
    const raw: unknown = JSON.parse(readSetting(REMINDER_STORAGE_KEY) ?? 'null');
    if (raw && typeof raw === 'object') {
      const r = raw as Record<string, unknown>;
      return {
        enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_REMINDERS.enabled,
        time: isTime(r.time) ? r.time : DEFAULT_REMINDERS.time,
      };
    }
  } catch {
    // corrupt JSON: use defaults
  }
  return DEFAULT_REMINDERS;
}

const listeners = new Set<() => void>();
let snapshot: ReminderSettings | null = null;

export function saveReminderSettings(next: ReminderSettings): void {
  writeSetting(REMINDER_STORAGE_KEY, JSON.stringify(next));
  snapshot = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// useSyncExternalStore needs the same object back until something changes.
function getSnapshot(): ReminderSettings {
  snapshot ??= readReminderSettings();
  return snapshot;
}

/** For tests: forget the cached value so the next read comes from storage. */
export function resetReminderSettingsCache(): void {
  snapshot = null;
}

export function useReminderSettings(): ReminderSettings {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
