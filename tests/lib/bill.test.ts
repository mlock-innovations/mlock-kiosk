import { describe, expect, it } from 'vitest';
import { summarizeBill, type BookingBill } from '../../src/lib/bill';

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

describe('summarizeBill', () => {
  it('owes nothing when there is no overdue charge', () => {
    expect(summarizeBill(BASE)).toEqual({
      hasDue: false,
      tone: 'paid',
      totalServicePaise: 8000,
      totalMinutes: 120,
      deductedFromWalletPaise: 0,
      remainingToPayPaise: 0,
    });
  });

  it('takes what it can from a wallet that cannot cover the overdue charge', () => {
    const summary = summarizeBill({ ...BASE, overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 5000 });
    expect(summary.hasDue).toBe(true);
    expect(summary.tone).toBe('wallet');
    expect(summary.totalServicePaise).toBe(16000);
    expect(summary.totalMinutes).toBe(240);
    expect(summary.deductedFromWalletPaise).toBe(5000);
    expect(summary.remainingToPayPaise).toBe(3000);
  });

  it('takes only the overdue amount from a wallet that has more than enough', () => {
    const summary = summarizeBill({ ...BASE, overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 20000 });
    expect(summary.deductedFromWalletPaise).toBe(8000);
    expect(summary.remainingToPayPaise).toBe(0);
    expect(summary.tone).toBe('wallet');
  });

  it('is red when money is owed and the wallet is empty', () => {
    const summary = summarizeBill({ ...BASE, overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 0 });
    expect(summary.tone).toBe('empty_wallet');
    expect(summary.deductedFromWalletPaise).toBe(0);
    expect(summary.remainingToPayPaise).toBe(8000);
  });

  it('refuses amounts and minutes that are negative or not whole numbers', () => {
    expect(() => summarizeBill({ ...BASE, overduePaise: -1 })).toThrow(RangeError);
    expect(() => summarizeBill({ ...BASE, walletBalancePaise: 10.5 })).toThrow(RangeError);
    expect(() => summarizeBill({ ...BASE, bookedMinutes: -5 })).toThrow(RangeError);
  });
});
