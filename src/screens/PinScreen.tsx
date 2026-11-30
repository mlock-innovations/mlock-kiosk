import { useState } from 'react';
import arrow from '../assets/arrow.svg';
import { HelpButton } from '../components/HelpButton';
import { Navbar } from '../components/Navbar';
import { NumberPad } from '../components/NumberPad';
import { PinBoxes } from '../components/PinBoxes';
import { useLanguage } from '../i18n/useLanguage';
import { appendDigit, removeLastDigit } from '../lib/digits';
import { PIN_LENGTH } from '../lib/pin';

interface PinScreenProps {
  onBack: () => void;
  onHelp: () => void;
  /** Called with the 6 digits when Continue is pressed. */
  onSubmit: (pin: string) => void;
  /** The PIN the server just refused. While exactly that entry is on screen it counts as wrong. */
  rejectedPin: string | null;
}

export function PinScreen({ onBack, onHelp, onSubmit, rejectedPin }: PinScreenProps) {
  const { t } = useLanguage();
  const [pin, setPin] = useState(rejectedPin ?? '');

  const isWrong = rejectedPin !== null && pin === rejectedPin;
  const isReady = pin.length === PIN_LENGTH && !isWrong;

  function handleContinue(): void {
    if (isReady) {
      onSubmit(pin);
    }
  }

  return (
    <div className="flex h-full flex-col items-center justify-between bg-white px-9 py-15">
      <div className="flex w-full max-w-[728px] flex-col items-center gap-10">
        <div className="flex w-full flex-col items-center gap-6">
          <Navbar onBack={onBack} />
          <p className="text-[32px] leading-10 font-semibold text-black">{t('pinTitle')}</p>
        </div>
        <p className="text-xl leading-7 text-muted">{t('pinHint')}</p>
      </div>

      <div className="flex w-full flex-col items-center gap-4">
        <PinBoxes enteredCount={pin.length} isWrong={isWrong} />
        <div className="min-h-[30px]">
          {isWrong ? (
            <p role="alert" className="text-xl leading-[30px] font-semibold text-danger">
              {t('incorrectPin')}
            </p>
          ) : null}
        </div>
      </div>

      <NumberPad
        onDigit={(digit) => {
          setPin(appendDigit(pin, digit, PIN_LENGTH));
        }}
        onBackspace={() => {
          setPin(removeLastDigit(pin));
        }}
        onClear={() => {
          setPin('');
        }}
      />

      <div className="flex w-[728px] flex-col items-start gap-6">
        <button
          type="button"
          onClick={handleContinue}
          disabled={!isReady}
          className={`flex h-[72px] w-full items-center justify-center gap-5 rounded-2xl border ${
            isReady ? 'border-pine bg-pine active:bg-black' : 'border-line bg-slate-200'
          }`}
        >
          <span className={`text-2xl leading-8 font-bold ${isReady ? 'text-white' : 'text-slate-500'}`}>
            {t('continueButton')}
          </span>
          {isReady ? <img src={arrow} alt="" className="h-[18px] w-[30px] shrink-0" /> : null}
        </button>
        <HelpButton onClick={onHelp} />
      </div>
    </div>
  );
}
