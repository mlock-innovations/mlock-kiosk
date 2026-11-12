import { useLanguage } from '../i18n/useLanguage';
import { MOBILE_LENGTH, formatMobile } from '../lib/mobile-number';

interface MobileNumberFieldProps {
  digits: string;
  hasError: boolean;
  onClear: () => void;
}

export function MobileNumberField({ digits, hasError, onClear }: MobileNumberFieldProps) {
  const { t } = useLanguage();
  const isEmpty = digits.length === 0;
  const showClear = !isEmpty && (digits.length === MOBILE_LENGTH || hasError);
  const dividerColor = hasError ? 'bg-danger' : isEmpty ? 'bg-line' : 'bg-brand';

  return (
    <div className="flex h-[72px] w-[726px] items-center gap-4 rounded-2xl border border-line bg-white px-5 shadow-chip">
      <p className="text-[32px] leading-10 font-semibold text-black">+91</p>
      <div className={`h-8 w-0.5 ${dividerColor}`} />
      <div className="flex w-full items-center justify-between">
        {isEmpty ? (
          <p className="text-[32px] leading-10 font-semibold text-faint">{t('mobilePlaceholder')}</p>
        ) : (
          <p className={`text-[32px] leading-10 font-semibold ${hasError ? 'text-danger' : 'text-black'}`}>
            {formatMobile(digits)}
          </p>
        )}
        {showClear ? (
          <button
            type="button"
            onClick={onClear}
            aria-label={t('clear')}
            className="flex h-14 w-14 items-center justify-center rounded-lg active:bg-surface"
          >
            <svg viewBox="0 0 26 26" fill="none" aria-hidden="true" className="h-6 w-6 text-black">
              <path
                d="M24.75 0.75L0.75 24.75M0.75 0.75L24.75 24.75"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}
