import { en, type PluralForms } from './en';

export type { PluralForms };
export type Lang = 'en' | 'ru';
export const LANGS: readonly Lang[] = ['en', 'ru'];
/** Each language is always shown in its own name, whatever the current UI language. */
export const LANG_NAMES: Record<Lang, string> = { en: 'English', ru: 'Русский' };

type En = typeof en;
export type MessageKey = keyof En;
export type StringKey = { [K in MessageKey]: En[K] extends string ? K : never }[MessageKey];
export type PluralKey = Exclude<MessageKey, StringKey>;
/** Every language must provide every key, in the same shape as English. */
export type Messages = { [K in MessageKey]: En[K] extends string ? string : PluralForms };
export type Vars = Record<string, string | number>;

export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

export function translate(messages: Messages, key: StringKey, vars?: Vars): string {
  return interpolate(messages[key], vars);
}

export function translatePlural(
  messages: Messages,
  lang: Lang,
  key: PluralKey,
  count: number,
  vars?: Vars,
): string {
  const forms = messages[key];
  const rule = new Intl.PluralRules(lang).select(count);
  const template =
    (rule === 'one' || rule === 'few' || rule === 'many' ? forms[rule] : undefined) ?? forms.other;
  return interpolate(template, { count, ...vars });
}

export function isLang(value: unknown): value is Lang {
  return value === 'en' || value === 'ru';
}

/** First supported language in the device's preference list; English otherwise. */
export function detectLanguage(deviceLanguages: readonly string[]): Lang {
  for (const tag of deviceLanguages) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLang(base)) return base;
  }
  return 'en';
}
