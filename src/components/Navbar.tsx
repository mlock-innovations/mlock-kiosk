import backArrow from '../assets/back-arrow.png';
import logo from '../assets/rect-logo.png';
import { useLanguage } from '../i18n/useLanguage';
import { LanguageToggle } from './LanguageToggle';

interface NavbarProps {
  /** When given, a back button is shown and calls this. */
  onBack?: () => void;
}

export function Navbar({ onBack }: NavbarProps) {
  const { t } = useLanguage();

  return (
    <nav className="w-full shrink-0 border-b border-line bg-white">
      <div className="flex min-h-[90px] w-full items-center justify-between">
        <div className="flex items-center gap-10">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={t('back')}
              className="flex h-14 w-14 items-center justify-center rounded-xl border border-line bg-white shadow-chip active:bg-surface"
            >
              <img src={backArrow} alt="" />
            </button>
          ) : null}
          <img src={logo} alt="MLock" className="h-[50px] w-[146px] max-w-none object-contain" />
        </div>
        <LanguageToggle />
      </div>
    </nav>
  );
}
