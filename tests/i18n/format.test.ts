import { describe, expect, it } from 'vitest';
import { fill, formatClockTime, formatDuration } from '../../src/i18n/format';
import { translations, type Language, type TranslationKey } from '../../src/i18n/translations';

function translator(language: Language): (key: TranslationKey) => string {
  return (key) => translations[language][key];
}

describe('fill', () => {
  it('puts values into the {placeholders} of a sentence', () => {
    expect(fill('Locker #{number}', { number: '10' })).toBe('Locker #10');
  });

  it('fills a placeholder that appears more than once', () => {
    expect(fill('{x} and {x}', { x: 'a' })).toBe('a and a');
  });

  it('leaves a placeholder alone when no value is given', () => {
    expect(fill('Hello {name}', {})).toBe('Hello {name}');
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0 Hrs'],
    [45, '45 Min'],
    [60, '1 Hr'],
    [90, '1 Hr 30 Min'],
    [120, '2 Hrs'],
    [150, '2 Hrs 30 Min'],
  ])('writes %i minutes as "%s" in English', (minutes, expected) => {
    expect(formatDuration(minutes, translator('en'))).toBe(expected);
  });

  it('writes durations in Hindi', () => {
    expect(formatDuration(60, translator('hi'))).toBe('1 घंटा');
    expect(formatDuration(150, translator('hi'))).toBe('2 घंटे 30 मिनट');
  });

  it('refuses a negative or fractional number of minutes', () => {
    expect(() => formatDuration(-1, translator('en'))).toThrow(RangeError);
    expect(() => formatDuration(1.5, translator('en'))).toThrow(RangeError);
  });
});

describe('formatClockTime', () => {
  it('shows Indian time with AM and PM, whatever time zone the computer is set to', () => {
    expect(formatClockTime(new Date('2026-10-26T04:30:00Z'))).toBe('10:00 AM');
    expect(formatClockTime(new Date('2026-10-26T13:05:00Z'))).toBe('6:35 PM');
    expect(formatClockTime(new Date('2026-10-25T18:30:00Z'))).toBe('12:00 AM');
  });
});
