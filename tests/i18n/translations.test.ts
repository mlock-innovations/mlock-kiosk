import { describe, expect, it } from 'vitest';
import { LANGUAGES, translations, type TranslationKey } from '../../src/i18n/translations';

const keys = Object.keys(translations.en) as TranslationKey[];

describe('translations', () => {
  it('offers English and Hindi', () => {
    expect([...LANGUAGES]).toEqual(['en', 'hi']);
  });

  it('has a non-empty text for every key in both languages', () => {
    for (const key of keys) {
      expect(translations.en[key].trim().length, `en.${key}`).toBeGreaterThan(0);
      expect(translations.hi[key].trim().length, `hi.${key}`).toBeGreaterThan(0);
    }
  });

  it('has a different Hindi text from the English one for every key', () => {
    for (const key of keys) {
      expect(translations.hi[key], key).not.toBe(translations.en[key]);
    }
  });
});
