export type LockerSize = 'small' | 'medium' | 'large' | 'phone';

/** What the kiosk needs to show about one booking. All money is whole paise, all durations whole minutes. */
export interface BookingBill {
  readonly lockerNumber: string;
  readonly lockerSize: LockerSize;
  readonly checkInAt: Date;
  readonly bookedMinutes: number;
  readonly overdueMinutes: number;
  readonly ratePerHourPaise: number;
  /** What the customer paid when booking. */
  readonly advancePaidPaise: number;
  /** The extra charge for staying longer than booked. 0 when on time. */
  readonly overduePaise: number;
  readonly walletBalancePaise: number;
}

/** paid: nothing owed. wallet: overdue and the wallet has money. empty_wallet: overdue and the wallet is empty. */
export type BillTone = 'paid' | 'wallet' | 'empty_wallet';

export interface BillSummary {
  readonly hasDue: boolean;
  readonly tone: BillTone;
  readonly totalServicePaise: number;
  readonly totalMinutes: number;
  /** How much the wallet can pay towards the overdue charge. The wallet never goes below zero. */
  readonly deductedFromWalletPaise: number;
  /** What is still owed after the wallet has paid its part. */
  readonly remainingToPayPaise: number;
}

function assertWhole(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a whole number that is not negative`);
  }
}

export function summarizeBill(bill: BookingBill): BillSummary {
  assertWhole('bookedMinutes', bill.bookedMinutes);
  assertWhole('overdueMinutes', bill.overdueMinutes);
  assertWhole('ratePerHourPaise', bill.ratePerHourPaise);
  assertWhole('advancePaidPaise', bill.advancePaidPaise);
  assertWhole('overduePaise', bill.overduePaise);
  assertWhole('walletBalancePaise', bill.walletBalancePaise);

  const hasDue = bill.overduePaise > 0;
  const deductedFromWalletPaise = Math.min(bill.walletBalancePaise, bill.overduePaise);
  const tone: BillTone = !hasDue ? 'paid' : bill.walletBalancePaise > 0 ? 'wallet' : 'empty_wallet';

  return {
    hasDue,
    tone,
    totalServicePaise: bill.advancePaidPaise + bill.overduePaise,
    totalMinutes: bill.bookedMinutes + bill.overdueMinutes,
    deductedFromWalletPaise,
    remainingToPayPaise: bill.overduePaise - deductedFromWalletPaise,
  };
}
