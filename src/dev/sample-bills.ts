import type { BookingBill } from '../lib/bill';

const BASE: BookingBill = {
  lockerNumber: '10',
  lockerSize: 'small',
  checkInAt: new Date('2026-10-26T04:30:00Z'),
  bookedMinutes: 120,
  overdueMinutes: 0,
  ratePerHourPaise: 4000,
  advancePaidPaise: 8000,
  overduePaise: 0,
  walletBalancePaise: 25000,
};

/** DEV ONLY sample numbers for looking at the bill screen. Opened at /dev/bill/<name> while developing. */
export const SAMPLE_BILLS: ReadonlyMap<string, BookingBill> = new Map<string, BookingBill>([
  ['paid', BASE],
  ['wallet', { ...BASE, overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 5000 }],
  ['empty', { ...BASE, overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 0 }],
  ['covered', { ...BASE, overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 25000 }],
]);
