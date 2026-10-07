import { readSetting } from '../lib/storage';

export type ThemePref = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'ofy.theme';
export const THEME_PREFS: readonly ThemePref[] = ['system', 'light', 'dark'];
const DARK_QUERY = '(prefers-color-scheme: dark)';

export function isThemePref(value: unknown): value is ThemePref {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function resolveTheme(pref: ThemePref, systemPrefersDark: boolean): Theme {
  if (pref === 'system') return systemPrefersDark ? 'dark' : 'light';
  return pref;
}

export function readThemePref(): ThemePref {
  const saved = readSetting(THEME_STORAGE_KEY);
  return isThemePref(saved) ? saved : 'system';
}

export function systemDarkQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** Called once before React renders, so the first paint is already in the right theme. */
export function applyInitialTheme(): void {
  applyTheme(resolveTheme(readThemePref(), systemDarkQuery()?.matches ?? false));
}
