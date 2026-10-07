import { createContext, useContext } from 'react';
import type { Lang, PluralKey, StringKey, Vars } from './i18n';

export type I18n = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: StringKey, vars?: Vars) => string;
  tp: (key: PluralKey, count: number, vars?: Vars) => string;
  formatDate: (date: Date, options: Intl.DateTimeFormatOptions) => string;
};

export const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside <I18nProvider>');
  return value;
}
