import { Navbar } from '../components/Navbar';
import { useLanguage } from '../i18n/useLanguage';

interface HelpScreenProps {
  onBack: () => void;
  /** Shown when the kiosk has a support number configured; otherwise a plain message is shown. */
  supportPhone: string | null;
}

export function HelpScreen({ onBack, supportPhone }: HelpScreenProps) {
  const { t } = useLanguage();

  return (
    <div className="flex h-full flex-col bg-white px-9 py-15">
      <Navbar onBack={onBack} />
      <section className="flex flex-1 flex-col items-center justify-center gap-2.5 overflow-hidden rounded-2xl border border-line bg-white p-5">
        <h2 className="text-2xl leading-8 font-bold text-black">{t('assistance')}</h2>
        {supportPhone ? (
          <p className="text-xl leading-7 text-black">
            {t('callSupport')} <span className="font-bold">{supportPhone}</span>
          </p>
        ) : (
          <p className="text-xl leading-7 text-black">{t('contactSupport')}</p>
        )}
      </section>
    </div>
  );
}
