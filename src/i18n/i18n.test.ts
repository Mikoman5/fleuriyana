import { describe, expect, it } from 'vitest';
import { detectLanguage, interpolate, translatePlural, type Messages } from './i18n';
import { MESSAGES } from './messages';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('interpolate', () => {
  it('fills known placeholders and leaves unknown ones visible', () => {
    expect(interpolate('Hi {name}, {missing}', { name: 'Yana' })).toBe('Hi Yana, {missing}');
  });
  it('does not resolve inherited object keys', () => {
    expect(interpolate('{toString}', {})).toBe('{toString}');
  });
});

describe('translatePlural', () => {
  it('uses all three Russian forms', () => {
    const ru = (n: number) => translatePlural(MESSAGES.ru, 'ru', 'orchids.count', n);
    expect(ru(1)).toBe('1 растение');
    expect(ru(2)).toBe('2 растения');
    expect(ru(5)).toBe('5 растений');
    expect(ru(11)).toBe('11 растений');
    expect(ru(21)).toBe('21 растение');
    expect(ru(22)).toBe('22 растения');
    expect(ru(0)).toBe('0 растений');
  });
  it('uses singular and plural in English', () => {
    expect(translatePlural(MESSAGES.en, 'en', 'orchids.count', 1)).toBe('1 plant');
    expect(translatePlural(MESSAGES.en, 'en', 'orchids.count', 0)).toBe('0 plants');
    expect(translatePlural(MESSAGES.en, 'en', 'orchids.count', 50)).toBe('50 plants');
  });
});

describe('detectLanguage', () => {
  it('picks the first supported device language', () => {
    expect(detectLanguage(['ru-RU', 'en-US'])).toBe('ru');
    expect(detectLanguage(['fr-CA', 'en-GB', 'ru'])).toBe('en');
    expect(detectLanguage(['RU'])).toBe('ru');
  });
  it('falls back to English', () => {
    expect(detectLanguage(['fr-FR'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });
});

describe('message catalogs', () => {
  const texts = (m: Messages) =>
    Object.entries(m).flatMap(([key, v]) =>
      typeof v === 'string' ? [[key, v] as const] : Object.entries(v).map(([form, s]) => [`${key}.${form}`, s] as const),
    );

  it('has no empty strings in any language', () => {
    for (const messages of Object.values(MESSAGES)) {
      for (const [key, value] of texts(messages)) {
        expect(value.trim(), key).not.toBe('');
      }
    }
  });

  it('uses the same placeholders in Russian as in English', () => {
    for (const key of Object.keys(MESSAGES.en) as (keyof Messages)[]) {
      const enValue = MESSAGES.en[key];
      const ruValue = MESSAGES.ru[key];
      const enText = typeof enValue === 'string' ? enValue : enValue.other;
      const ruTexts = typeof ruValue === 'string' ? [ruValue] : Object.values(ruValue);
      for (const text of ruTexts) {
        expect(placeholders(text), key).toEqual(placeholders(enText));
      }
    }
  });

  it('gives Russian plurals the one/few/many forms', () => {
    for (const value of Object.values(MESSAGES.ru)) {
      if (typeof value === 'string') continue;
      expect(value.one).toBeTruthy();
      expect(value.few).toBeTruthy();
      expect(value.many).toBeTruthy();
    }
  });
});
