import { HelpButton } from '../components/HelpButton';
import { Navbar } from '../components/Navbar';
import type { TranslationKey } from '../i18n/translations';
import { useLanguage } from '../i18n/useLanguage';

export interface NoticeAction {
  readonly labelKey: TranslationKey;
  readonly onPress: () => void;
}

interface NoticeScreenProps {
  tone: 'warning' | 'error';
  titleKey: TranslationKey;
  messageKey: TranslationKey;
  primary: NoticeAction;
  secondary: NoticeAction | null;
  onHelp: () => void;
}

const TONE_CLASS = {
  warning: 'bg-amber-100 text-amber-600',
  error: 'bg-red-100 text-danger',
} as const;

/** One screen for every "something stopped the visit" message: what happened, and what to do next. */
export function NoticeScreen({ tone, titleKey, messageKey, primary, secondary, onHelp }: NoticeScreenProps) {
  const { t } = useLanguage();

  return (
    <div className="flex h-full flex-col items-center bg-white px-9 py-15">
      <Navbar />
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-8 text-center">
        <div className={`flex h-28 w-28 items-center justify-center rounded-full ${TONE_CLASS[tone]}`}>
          <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className="h-14 w-14">
            <path d="M24 11v18" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            <circle cx="24" cy="38" r="3" fill="currentColor" />
          </svg>
        </div>
        <h1 className="text-[40px] leading-12 font-bold text-black">{t(titleKey)}</h1>
        <p className="max-w-[620px] text-2xl leading-9 text-muted">{t(messageKey)}</p>
      </div>

      <div className="flex w-[728px] flex-col gap-6">
        <button
          type="button"
          onClick={primary.onPress}
          className="flex h-18 w-full items-center justify-center rounded-2xl border border-line bg-ink shadow-card active:bg-black"
        >
          <span className="text-2xl leading-8 font-bold text-white">{t(primary.labelKey)}</span>
        </button>
        {secondary ? (
          <button
            type="button"
            onClick={secondary.onPress}
            className="flex h-15 w-full items-center justify-center rounded-2xl border border-line bg-white shadow-card active:bg-surface"
          >
            <span className="text-xl leading-7 font-semibold text-black">{t(secondary.labelKey)}</span>
          </button>
        ) : null}
        <HelpButton onClick={onHelp} />
      </div>
    </div>
  );
}
