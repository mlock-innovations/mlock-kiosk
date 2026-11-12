import { useEffect, useRef, useState } from 'react';
import { fill } from '../i18n/format';
import { useLanguage } from '../i18n/useLanguage';

/** How long the "locker is open" message shows before the kiosk goes back to Home. */
export const UNLOCKED_SECONDS = 5;

interface UnlockedScreenProps {
  lockerNumber: string;
  onDone: () => void;
  seconds?: number;
}

/** Tells the customer which door just opened, counts down, then calls onDone exactly once. */
export function UnlockedScreen({ lockerNumber, onDone, seconds = UNLOCKED_SECONDS }: UnlockedScreenProps) {
  const { t } = useLanguage();
  const [secondsLeft, setSecondsLeft] = useState(seconds);
  const onDoneRef = useRef(onDone);
  const finished = useRef(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (secondsLeft > 0 || finished.current) return;
    finished.current = true;
    onDoneRef.current();
  }, [secondsLeft]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-10 bg-white px-9 text-center">
      <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r="64" fill="#E6F4EA" stroke="#86EFAC" strokeWidth="4" />
        <path d="M42 72 L62 92 L100 50" fill="none" stroke="#056B3A" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="text-[48px] leading-14 font-bold text-forest">{fill(t('unlockedTitle'), { number: lockerNumber })}</p>
      <p className="max-w-[620px] text-[28px] leading-10 text-pine">{t('unlockedMessage')}</p>
      <p className="text-[22px] leading-8 text-muted">{fill(t('unlockedReturning'), { seconds: String(secondsLeft) })}</p>
    </div>
  );
}
