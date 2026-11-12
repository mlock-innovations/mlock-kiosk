import arrowIcon from '../assets/arrow.svg';
import { HelpButton } from '../components/HelpButton';
import { Navbar } from '../components/Navbar';
import { fill, formatClockTime, formatDuration } from '../i18n/format';
import type { TranslationKey } from '../i18n/translations';
import { useLanguage } from '../i18n/useLanguage';
import { summarizeBill, type BillTone, type BookingBill, type LockerSize } from '../lib/bill';
import { formatPaise } from '../lib/money';

interface BookingScreenProps {
  bill: BookingBill;
  onContinue: () => void;
  onBack: () => void;
  onHelp: () => void;
}

interface ToneStyle {
  shell: string;
  title: string;
  badge: string;
  status: string;
  highlight: string;
}

// The three colour states of the original design: green (nothing owed), amber (overdue, wallet has money), red (overdue, wallet empty).
const TONES: Record<BillTone, ToneStyle> = {
  paid: {
    shell: 'border-[#86EFAC] bg-[#E6F4EA]',
    title: 'text-[#056B3A]',
    badge: 'border-slate-300 text-pine',
    status: 'border-[#86EFAC] bg-[#E6F4EA] text-[#056B3A]',
    highlight: 'text-[#056B3A]',
  },
  wallet: {
    shell: 'border-[#F59E0B] bg-[#FEF3C7]',
    title: 'text-[#D97706]',
    badge: 'border-[#F59E0B] text-[#D97706]',
    status: 'border-[#F59E0B] bg-[#FEF3C7] text-[#D97706]',
    highlight: 'text-[#D97706]',
  },
  empty_wallet: {
    shell: 'border-[#EF4444] bg-[#FEE2E2]',
    title: 'text-[#DC2626]',
    badge: 'border-[#EF4444] text-[#DC2626]',
    status: 'border-[#EF4444] bg-[#FEE2E2] text-[#DC2626]',
    highlight: 'text-[#DC2626]',
  },
};

const SIZE_KEYS: Record<LockerSize, TranslationKey> = {
  small: 'sizeSmall',
  medium: 'sizeMedium',
  large: 'sizeLarge',
  phone: 'sizePhone',
};

interface BillRow {
  id: string;
  lines: ReadonlyArray<{ text: string; className: string }>;
  rate: string;
  value: string;
  valueClassName: string;
}

/** "Booking found": the locker, the times, and the bill, coloured by whether anything is owed. */
export function BookingScreen({ bill, onContinue, onBack, onHelp }: BookingScreenProps) {
  const { t } = useLanguage();
  const summary = summarizeBill(bill);
  const style = TONES[summary.tone];
  const bookedDuration = formatDuration(bill.bookedMinutes, t);
  const overdueDuration = formatDuration(bill.overdueMinutes, t);
  const rate = fill(t('ratePerHour'), { rate: formatPaise(bill.ratePerHourPaise) });

  const rows: BillRow[] = [
    {
      id: 'booking',
      lines: [
        { text: fill(t('billBookingAmount'), { duration: bookedDuration }), className: 'text-pine' },
        { text: t('billPaidInAdvance'), className: 'text-forest' },
      ],
      rate,
      value: formatPaise(bill.advancePaidPaise),
      valueClassName: 'text-pine',
    },
    {
      id: 'overdue',
      lines: [
        { text: t('billOverdueCharge'), className: 'text-pine' },
        { text: fill(t('billExtraUsed'), { duration: overdueDuration }), className: 'text-slate-700' },
      ],
      rate,
      value: formatPaise(bill.overduePaise),
      valueClassName: 'text-pine',
    },
    {
      id: 'total',
      lines: [{ text: t('billTotalService'), className: 'text-pine' }],
      rate: fill(t('billTotalTime'), { duration: formatDuration(summary.totalMinutes, t) }),
      value: formatPaise(summary.totalServicePaise),
      valueClassName: 'text-pine',
    },
    {
      id: 'advance',
      lines: [
        { text: t('billLessAdvance'), className: 'text-pine' },
        { text: t('billInitialPayment'), className: 'text-slate-700' },
      ],
      rate: '-',
      value: `-${formatPaise(bill.advancePaidPaise)}`,
      valueClassName: 'text-forest',
    },
  ];

  const primaryLabel = summary.hasDue ? t('continueToPayment') : fill(t('unlockLockerButton'), { number: bill.lockerNumber });

  return (
    <div data-tone={summary.tone} className="flex h-full flex-col items-center justify-between bg-white px-9 py-15">
      <Navbar onBack={onBack} />

      <div className={`flex w-[728px] flex-col items-start gap-5 overflow-hidden rounded-2xl border-[1.5px] p-5 ${style.shell}`}>
        <p className={`w-full text-center text-[40px] leading-12 font-bold ${style.title}`}>{t('bookingFoundTitle')}</p>

        <div className="flex items-center gap-6">
          <p className="text-[32px] leading-10 font-semibold text-pine">{fill(t('lockerNumberLabel'), { number: bill.lockerNumber })}</p>
          <span className={`rounded-[20px] border bg-white p-2.5 text-lg leading-7 text-nowrap shadow-chip ${style.badge}`}>
            {t(SIZE_KEYS[bill.lockerSize])}
          </span>
        </div>

        <div className="flex w-full items-stretch gap-4">
          <div className="flex flex-1 flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-chip">
            <div className="flex items-center justify-between gap-6">
              <p className="text-lg leading-7 text-slate-700">{t('checkIn')}</p>
              <p className="text-lg leading-7 text-pine">{formatClockTime(bill.checkInAt)}</p>
            </div>
            <div className="flex items-center justify-between gap-6">
              <p className="text-lg leading-7 text-slate-700">{t('duration')}</p>
              <p className="text-lg leading-7 text-pine">{bookedDuration}</p>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-chip">
            <div className="flex items-center justify-between gap-6">
              <p className="text-lg leading-7 text-slate-700">{t('status')}</p>
              <span
                data-testid="bill-status"
                className={`rounded-[20px] border px-2 py-0.5 text-lg leading-7 text-nowrap ${style.status}`}
              >
                {summary.hasDue ? t('delayed') : t('onTime')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-6">
              <p className="text-lg leading-7 text-slate-700">{t('delayedTime')}</p>
              <p className="text-lg leading-7 text-pine">{overdueDuration}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex w-[728px] flex-col items-start gap-2.5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
        <p className="text-[32px] leading-10 font-semibold text-pine">{t('billDetails')}</p>

        <div className="flex w-full flex-col items-center justify-center gap-2.5">
          <div className="flex w-full flex-col items-start overflow-hidden rounded-2xl border-2 border-dashed border-purple-400 bg-white">
            <div className="grid w-full grid-cols-[2.1fr_1.1fr_0.9fr] items-center border-b border-slate-200 px-4 py-3">
              <p className="text-[20px] leading-7 font-medium text-pine">{t('billColDescription')}</p>
              <p className="text-center text-[20px] leading-7 font-medium text-pine">{t('billColRate')}</p>
              <p className="text-right text-[20px] leading-7 font-medium text-pine">{t('billColAmount')}</p>
            </div>

            {rows.map((row) => (
              <div
                key={row.id}
                className="grid w-full grid-cols-[2.1fr_1.1fr_0.9fr] items-center border-b border-slate-200 px-4 py-3 last:border-b-0"
              >
                <div className="flex flex-col justify-center gap-1 pr-6">
                  {row.lines.map((line) => (
                    <p key={line.text} className={`text-[18px] leading-[26px] font-medium ${line.className}`}>
                      {line.text}
                    </p>
                  ))}
                </div>
                <p className="text-center text-[18px] leading-[26px] font-medium text-pine">{row.rate}</p>
                <p className={`text-right text-[18px] leading-[26px] font-medium ${row.valueClassName}`}>{row.value}</p>
              </div>
            ))}
          </div>

          <div className={`w-full overflow-hidden rounded-2xl border ${style.shell}`}>
            <div className="flex w-full items-center justify-between px-4 py-3">
              <div className="flex flex-col justify-center gap-1">
                <p className="text-[20px] leading-7 font-medium text-pine">{t('billTotalOverdue')}</p>
                <p className={`text-[20px] leading-7 font-medium ${style.highlight}`}>
                  {summary.hasDue ? fill(t('billExtraTimeCharge'), { duration: overdueDuration }) : t('billFullyPaid')}
                </p>
              </div>
              <div className="flex flex-col items-end justify-center">
                <p data-testid="bill-total-due" className={`text-[20px] leading-7 font-medium ${style.highlight}`}>
                  {formatPaise(bill.overduePaise)}
                </p>
                <p className={`text-[20px] leading-7 font-medium ${style.highlight}`}>{summary.hasDue ? '' : t('billPaid')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex w-[728px] flex-col items-start gap-4 pt-4">
        <button
          type="button"
          onClick={onContinue}
          className="flex h-18 w-full items-center justify-center gap-5 rounded-2xl border border-line bg-pine shadow-card text-nowrap active:bg-black"
        >
          <span className="text-2xl leading-8 font-bold text-white">{primaryLabel}</span>
          <img src={arrowIcon} alt="" className="h-[18px] w-[30px] shrink-0" />
        </button>
        <HelpButton onClick={onHelp} />
      </div>
    </div>
  );
}
