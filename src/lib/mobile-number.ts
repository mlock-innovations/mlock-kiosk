export const MOBILE_LENGTH = 10;

const VALID_INDIAN_MOBILE = /^[6-9]\d{9}$/;
const POSSIBLE_START = /^[6-9]/;

/** True for exactly 10 digits starting with 6, 7, 8 or 9 (the same rule the server uses). */
export function isValidIndianMobile(digits: string): boolean {
  return VALID_INDIAN_MOBILE.test(digits);
}

/** True when the first digit is one that no Indian mobile number can start with. */
export function hasImpossibleStart(digits: string): boolean {
  return digits.length > 0 && !POSSIBLE_START.test(digits);
}

/** "9876543210" becomes "98765 43210" for display. */
export function formatMobile(digits: string): string {
  return digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
}

/** The form the server stores: +91 followed by the 10 digits. */
export function toIndianE164(digits: string): string {
  return `+91${digits}`;
}
