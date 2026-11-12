import arrow from '../assets/arrow.svg';
import trolley from '../assets/trolley.png';
import { HelpButton } from '../components/HelpButton';
import { Navbar } from '../components/Navbar';
import { useLanguage } from '../i18n/useLanguage';

interface HomeScreenProps {
  onRetrieve: () => void;
  onHelp: () => void;
}

export function HomeScreen({ onRetrieve, onHelp }: HomeScreenProps) {
  const { t } = useLanguage();

  return (
    <div className="flex h-full flex-col items-center justify-between bg-white px-9 py-15">
      <Navbar />

      <div className="flex w-fit items-center justify-center rounded-4xl border border-line bg-white px-4 py-2.5">
        <p className="w-fit text-[40px] leading-12 font-bold text-nowrap text-brand">{t('smartStation')}</p>
      </div>

      <p className="w-fit text-[40px] leading-12 font-bold text-black">
        {t('storeBags')}
        <br />
        {t('exploreFreely')}
      </p>

      <div className="relative h-100 w-100 shrink-0">
        <img src={trolley} alt="" className="absolute top-0 left-0 h-100 w-100 max-w-none" />
      </div>

      <p className="w-fit text-xl leading-7 text-muted">{t('collectStored')}</p>

      <div className="flex w-182 flex-col items-center justify-center gap-6">
        <button
          type="button"
          onClick={onRetrieve}
          className="group flex h-18 w-full items-center justify-center gap-5 rounded-2xl border border-line bg-ink text-nowrap shadow-card transition-colors duration-100 active:bg-white"
        >
          <span className="w-fit text-2xl leading-8 font-bold text-white group-active:text-black">
            {t('retrieve')}
          </span>
          <img src={arrow} alt="" className="h-[18px] w-[30px] shrink-0 group-active:invisible" />
        </button>

        <HelpButton onClick={onHelp} />
      </div>
    </div>
  );
}
