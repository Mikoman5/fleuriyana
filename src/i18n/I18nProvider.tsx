import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readSetting, writeSetting } from '../lib/storage';
import { I18nContext, type I18n } from './context';
import { detectLanguage, isLang, translate, translatePlural, type Lang } from './i18n';
import { MESSAGES } from './messages';

export const LANG_STORAGE_KEY = 'ofy.lang';

function initialLang(): Lang {
  const saved = readSetting(LANG_STORAGE_KEY);
  if (isLang(saved)) return saved;
  return detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeSetting(LANG_STORAGE_KEY, next);
  }, []);

  const value = useMemo<I18n>(() => {
    const messages = MESSAGES[lang];
    return {
      lang,
      setLang,
      t: (key, vars) => translate(messages, key, vars),
      tp: (key, count, vars) => translatePlural(messages, lang, key, count, vars),
      formatDate: (date, options) => new Intl.DateTimeFormat(lang, options).format(date),
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
