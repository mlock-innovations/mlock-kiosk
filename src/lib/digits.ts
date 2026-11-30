/** Adds one digit to the end, ignoring anything that is not a single digit or would be too long. */
export function appendDigit(current: string, digit: string, maxLength: number): string {
  if (!/^[0-9]$/.test(digit)) return current;
  if (current.length >= maxLength) return current;
  return current + digit;
}

export function removeLastDigit(current: string): string {
  return current.slice(0, -1);
}
