import { describe, expect, it } from 'vitest';
import { appendDigit, removeLastDigit } from '../../src/lib/digits';

describe('appendDigit', () => {
  it('adds a digit to the end', () => {
    expect(appendDigit('12', '3', 10)).toBe('123');
  });

  it('ignores a digit once the maximum length is reached', () => {
    expect(appendDigit('123', '4', 3)).toBe('123');
  });

  it('ignores anything that is not a single digit', () => {
    expect(appendDigit('1', 'a', 10)).toBe('1');
    expect(appendDigit('1', '', 10)).toBe('1');
    expect(appendDigit('1', '23', 10)).toBe('1');
  });
});

describe('removeLastDigit', () => {
  it('removes the last digit', () => {
    expect(removeLastDigit('123')).toBe('12');
  });

  it('does nothing on an empty entry', () => {
    expect(removeLastDigit('')).toBe('');
  });
});
