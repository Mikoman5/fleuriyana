import { describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, applyInitialTheme, readThemePref, resolveTheme } from './theme';

describe('resolveTheme', () => {
  it('follows the phone when set to Auto', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
  it('ignores the phone when set explicitly', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('readThemePref', () => {
  it('defaults to Auto, including for junk values', () => {
    expect(readThemePref()).toBe('system');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(readThemePref()).toBe('system');
  });
  it('reads a saved preference', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(readThemePref()).toBe('dark');
  });
});

describe('applyInitialTheme', () => {
  it('sets the theme before render, even without matchMedia', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    applyInitialTheme();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
