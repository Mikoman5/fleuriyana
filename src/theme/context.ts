import { createContext, useContext } from 'react';
import type { Theme, ThemePref } from './theme';

export type ThemeState = {
  pref: ThemePref;
  theme: Theme;
  setPref: (pref: ThemePref) => void;
};

export const ThemeContext = createContext<ThemeState | null>(null);

export function useTheme(): ThemeState {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>');
  return value;
}
