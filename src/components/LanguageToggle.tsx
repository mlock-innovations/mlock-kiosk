import { useLanguage } from '../i18n/useLanguage';

export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <div className="flex h-14 items-center justify-center gap-1 rounded-full border border-line bg-surface px-3 shadow-chip">
      <button
        type="button"
        aria-pressed={language === 'en'}
        onClick={() => {
          setLanguage('en');
        }}
        className={`min-h-12 px-2 text-xl leading-7 ${language === 'en' ? 'text-brand' : 'text-black'}`}
      >
        ENG
      </button>
      <span aria-hidden="true" className="text-xl leading-7 text-black">
        |
      </span>
      <button
        type="button"
        aria-pressed={language === 'hi'}
        onClick={() => {
          setLanguage('hi');
        }}
        className={`min-h-12 px-2 text-xl leading-7 ${language === 'hi' ? 'text-brand' : 'text-black'}`}
      >
        हिंदी
      </button>
    </div>
  );
}
