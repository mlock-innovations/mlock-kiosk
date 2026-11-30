import { log } from '../lib/log';
import { UnlockedScreen } from '../screens/UnlockedScreen';

/** DEV ONLY. Shows the "locker is open" screen with a sample locker number at /dev/unlocked. */
export function UnlockedPreview() {
  return (
    <UnlockedScreen
      lockerNumber="10"
      onDone={() => {
        log.info('dev.unlocked_preview.done', 'Countdown finished on the sample unlocked screen');
      }}
    />
  );
}
