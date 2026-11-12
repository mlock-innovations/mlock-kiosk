import { describe, expect, it } from 'vitest';
import { translations, type TranslationKey } from '../../src/i18n/translations';

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].flatMap((match) => (match[1] ? [match[1]] : [])).sort();
}

describe('translation placeholders', () => {
  it('uses the same {placeholders} in English and Hindi for every text', () => {
    const keys = Object.keys(translations.en) as TranslationKey[];
    const mismatches = keys.filter(
      (key) => placeholders(translations.en[key]).join(',') !== placeholders(translations.hi[key]).join(','),
    );
    expect(mismatches).toEqual([]);
  });
});
