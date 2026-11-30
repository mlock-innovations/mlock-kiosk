import backspaceIcon from '../assets/backspace.png';
import clearIcon from '../assets/clear.png';
import { useLanguage } from '../i18n/useLanguage';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

const KEY_CLASS =
  'flex h-[90px] w-[190px] flex-col items-center justify-center rounded-2xl border border-line bg-white shadow-chip transition-all duration-150 active:bg-surface active:shadow-[0_12px_24px_-4px_rgba(16,24,40,0.12)]';
const ROW_CLASS = 'flex w-full items-center justify-center gap-[60px]';

interface NumberPadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
}

export function NumberPad({ onDigit, onBackspace, onClear }: NumberPadProps) {
  const { t } = useLanguage();

  return (
    <div className="flex w-[728px] flex-col items-center justify-center gap-5">
      {ROWS.map((row) => (
        <div key={row.join('')} className={ROW_CLASS}>
          {row.map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => {
                onDigit(digit);
              }}
              className={KEY_CLASS}
            >
              <span className="text-[40px] leading-[48px] font-bold text-black">{digit}</span>
            </button>
          ))}
        </div>
      ))}

      <div className={ROW_CLASS}>
        <button type="button" onClick={onBackspace} aria-label={t('backspace')} className={KEY_CLASS}>
          <img src={backspaceIcon} alt="" className="h-12 w-12" />
        </button>
        <button
          type="button"
          onClick={() => {
            onDigit('0');
          }}
          className={KEY_CLASS}
        >
          <span className="text-[40px] leading-[48px] font-bold text-black">0</span>
        </button>
        <button type="button" onClick={onClear} aria-label={t('clear')} className={KEY_CLASS}>
          <img src={clearIcon} alt="" className="h-12 w-12 object-contain" />
        </button>
      </div>
    </div>
  );
}
