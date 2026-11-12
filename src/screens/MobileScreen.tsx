import { useState } from 'react';
import arrow from '../assets/arrow.svg';
import { HelpButton } from '../components/HelpButton';
import { MobileNumberField } from '../components/MobileNumberField';
import { Navbar } from '../components/Navbar';
import { NumberPad } from '../components/NumberPad';
import { useLanguage } from '../i18n/useLanguage';
import { appendDigit, removeLastDigit } from '../lib/digits';
import { MOBILE_LENGTH, hasImpossibleStart, isValidIndianMobile } from '../lib/mobile-number';

interface MobileScreenProps {
  onBack: () => void;
  onHelp: () => void;
  /** Called with the 10 digits, only when they form a valid Indian mobile number. */
  onContinue: (mobileDigits: string) => void;
}

export function MobileScreen({ onBack, onHelp, onContinue }: MobileScreenProps) {
  const { t } = useLanguage();
  const [digits, setDigits] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const isValid = isValidIndianMobile(digits);
  const hasError = hasImpossibleStart(digits) || (submitAttempted && !isValid);

  function edit(next: string): void {
    setSubmitAttempted(false);
    setDigits(next);
  }

  function handleContinue(): void {
    if (!isValid) {
      setSubmitAttempted(true);
      return;
    }
    onContinue(digits);
  }

  return (
    <div className="flex h-full flex-col items-center justify-between bg-white px-9 py-15">
      <div className="flex w-full max-w-[728px] flex-col items-center gap-10">
        <div className="flex w-full flex-col items-center gap-6">
          <Navbar onBack={onBack} />
          <p className="text-[32px] leading-10 font-semibold text-black">{t('enterMobile')}</p>
        </div>
        {hasError ? (
          <p role="alert" className="text-xl leading-7 font-medium text-danger">
            {t('invalidMobile')}
          </p>
        ) : (
          <p className="text-xl leading-7 text-muted">{t('mobileHint')}</p>
        )}
      </div>

      <MobileNumberField
        digits={digits}
        hasError={hasError}
        onClear={() => {
          edit('');
        }}
      />

      <NumberPad
        onDigit={(digit) => {
          edit(appendDigit(digits, digit, MOBILE_LENGTH));
        }}
        onBackspace={() => {
          edit(removeLastDigit(digits));
        }}
        onClear={() => {
          edit('');
        }}
      />

      <div className="flex w-[728px] flex-col items-start gap-6">
        <button
          type="button"
          onClick={handleContinue}
          className={`flex h-[72px] w-full items-center justify-center gap-5 rounded-2xl border border-line shadow-card ${
            isValid ? 'bg-ink active:bg-black' : 'bg-surface'
          }`}
        >
          <span className={`text-2xl leading-8 font-bold ${isValid ? 'text-white' : 'text-faint'}`}>
            {t('continueButton')}
          </span>
          {isValid ? <img src={arrow} alt="" className="h-[18px] w-[30px] shrink-0" /> : null}
        </button>
        <HelpButton onClick={onHelp} />
      </div>
    </div>
  );
}
