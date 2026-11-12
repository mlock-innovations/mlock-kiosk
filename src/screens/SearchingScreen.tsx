import { useEffect, useState } from 'react';
import { LockerWall } from '../components/LockerWall';
import { Navbar } from '../components/Navbar';
import { SearchProgress } from '../components/SearchProgress';
import { useLanguage } from '../i18n/useLanguage';

const STEP_KEYS = ['searchingStepPin', 'searchingStepLockers', 'searchingStepBooking'] as const;
const STEP_INTERVAL_MS = 1100;

/** Shown while the server checks the number and PIN and looks for the booking at this station. */
export function SearchingScreen() {
  const { t } = useLanguage();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStepIndex((current) => Math.min(current + 1, STEP_KEYS.length - 1));
    }, STEP_INTERVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const stepKey = STEP_KEYS[stepIndex] ?? 'searchingStepBooking';

  return (
    <div className="flex h-full flex-col items-center bg-white px-9 py-15">
      <Navbar />
      <div className="flex flex-1 flex-col items-center justify-center gap-10">
        <p className="text-[32px] leading-10 font-semibold text-black">{t('searchingTitle')}</p>
        <LockerWall />
        <div className="flex flex-col items-center gap-6">
          <div role="status" className="flex h-8 items-center">
            <p key={stepKey} className="animate-text-in text-2xl leading-8 font-medium text-muted">
              {t(stepKey)}
            </p>
          </div>
          <SearchProgress total={STEP_KEYS.length} current={stepIndex} />
        </div>
      </div>
    </div>
  );
}
