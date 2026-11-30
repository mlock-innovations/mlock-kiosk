import { useEffect, useRef, useState } from 'react';
import arrowIcon from '../assets/arrow.svg';
import { HelpButton } from '../components/HelpButton';
import { Navbar } from '../components/Navbar';
import { fill } from '../i18n/format';
import { useLanguage } from '../i18n/useLanguage';
import { summarizeBill, type BookingBill } from '../lib/bill';
import { formatPaise } from '../lib/money';

interface WalletScreenProps {
  bill: BookingBill;
  onUnlock: () => void;
  onBack: () => void;
  onHelp: () => void;
  /** When given, the screen counts down and calls this once the time is up. Without it there is no countdown. */
  onExpire?: () => void;
  /** How long the customer has to tap Unlock. */
  seconds?: number;
}

interface WalletRow {
  id: string;
  label: string;
  value: string;
}

/** How long the customer has to tap Unlock on the payment screen before the kiosk goes back to Home. */
export const WALLET_SECONDS = 60;

/**
 * Shown only when overtime is owed. The overdue amount is taken from the wallet first; whatever the wallet cannot cover
 * becomes an outstanding charge the customer pays later in the MLock app. There is no other way to pay at the kiosk.
 */
export function WalletScreen({ bill, onUnlock, onBack, onHelp, onExpire, seconds = WALLET_SECONDS }: WalletScreenProps) {
  const { t } = useLanguage();
  const [secondsLeft, setSecondsLeft] = useState(seconds);
  const onExpireRef = useRef(onExpire);
  const finished = useRef(false);
  const counting = onExpire !== undefined;

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [counting]);

  useEffect(() => {
    if (!counting || secondsLeft > 0 || finished.current) return;
    finished.current = true;
    onExpireRef.current?.();
  }, [counting, secondsLeft]);

  const summary = summarizeBill(bill);
  const walletAfterPaise = bill.walletBalancePaise - summary.deductedFromWalletPaise;
  const hasOutstanding = summary.remainingToPayPaise > 0;
  const taken = summary.deductedFromWalletPaise > 0 ? `-${formatPaise(summary.deductedFromWalletPaise)}` : formatPaise(0);

  const rows: WalletRow[] = [
    { id: 'wallet-overdue', label: t('walletOverdueAmount'), value: formatPaise(bill.overduePaise) },
    { id: 'wallet-balance', label: t('walletBalanceNow'), value: formatPaise(bill.walletBalancePaise) },
    { id: 'wallet-taken', label: t('walletTaken'), value: taken },
    { id: 'wallet-after', label: t('walletBalanceAfter'), value: formatPaise(walletAfterPaise) },
  ];

  return (
    <div className="flex h-full flex-col items-center justify-between bg-white px-9 py-15">
      <Navbar onBack={onBack} />

      <div className="flex w-[728px] flex-col items-start gap-6">
        <p className="w-full text-center text-[40px] leading-12 font-bold text-pine">{t('walletTitle')}</p>
        <p className="w-full text-center text-[32px] leading-10 font-semibold text-forest">
          {fill(t('lockerNumberLabel'), { number: bill.lockerNumber })}
        </p>

        <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center justify-between border-b border-slate-200 px-6 py-5 last:border-b-0">
              <p className="text-[24px] leading-8 text-slate-700">{row.label}</p>
              <p data-testid={row.id} className="text-[28px] leading-9 font-semibold text-pine">
                {row.value}
              </p>
            </div>
          ))}
        </div>

        {hasOutstanding ? (
          <div data-testid="outstanding-notice" className="flex w-full flex-col gap-2 rounded-2xl border-[1.5px] border-[#EF4444] bg-[#FEE2E2] p-6">
            <p className="text-[26px] leading-9 font-bold text-[#DC2626]">
              {fill(t('outstandingTitle'), { amount: formatPaise(summary.remainingToPayPaise) })}
            </p>
            <p className="text-[22px] leading-8 text-slate-700">{t('outstandingMessage')}</p>
          </div>
        ) : (
          <div data-testid="wallet-covers" className="flex w-full rounded-2xl border-[1.5px] border-[#86EFAC] bg-[#E6F4EA] p-6">
            <p className="text-[26px] leading-9 font-bold text-[#056B3A]">{t('walletCoversAll')}</p>
          </div>
        )}
      </div>

      <div className="flex w-[728px] flex-col items-start gap-4 pt-4">
        <button
          type="button"
          onClick={onUnlock}
          className="flex h-18 w-full items-center justify-center gap-5 rounded-2xl border border-line bg-pine shadow-card text-nowrap active:bg-black"
        >
          <span className="text-2xl leading-8 font-bold text-white">{fill(t('unlockLockerButton'), { number: bill.lockerNumber })}</span>
          <img src={arrowIcon} alt="" className="h-[18px] w-[30px] shrink-0" />
        </button>
        {counting ? (
          <p className="w-full text-center text-[22px] leading-8 text-muted">{fill(t('walletUnlockWithin'), { seconds: String(secondsLeft) })}</p>
        ) : null}
        <HelpButton onClick={onHelp} />
      </div>
    </div>
  );
}
