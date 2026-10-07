import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { writeSetting } from '../lib/storage';
import { ThemeContext, type ThemeState } from './context';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  readThemePref,
  resolveTheme,
  systemDarkQuery,
  type ThemePref,
} from './theme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(readThemePref);
  const [systemDark, setSystemDark] = useState(() => systemDarkQuery()?.matches ?? false);

  // Follow the phone's light/dark switch live while the preference is "Auto".
  useEffect(() => {
    const query = systemDarkQuery();
    if (!query) return;
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(pref, systemDark);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setPref = useCallback((next: ThemePref) => {
    setPrefState(next);
    writeSetting(THEME_STORAGE_KEY, next);
  }, []);

  const value = useMemo<ThemeState>(() => ({ pref, theme, setPref }), [pref, theme, setPref]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
