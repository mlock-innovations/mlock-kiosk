import { useLanguage } from '../i18n/useLanguage';

interface HelpButtonProps {
  onClick: () => void;
}

export function HelpButton({ onClick }: HelpButtonProps) {
  const { t } = useLanguage();

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-15 w-full items-center justify-center rounded-2xl border border-line bg-surface text-nowrap shadow-card active:bg-gray-200"
    >
      <span className="w-fit text-xl leading-7 text-muted">{t('needHelp')}</span>
    </button>
  );
}
