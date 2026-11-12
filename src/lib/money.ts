// All money in the kiosk is a whole number of paise, the same as the backend. Rupees exist only on screen.
const WHOLE_RUPEES = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const WITH_PAISE = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError('Money must be a whole number of paise');
  }
  return (paise % 100 === 0 ? WHOLE_RUPEES : WITH_PAISE).format(paise / 100);
}
