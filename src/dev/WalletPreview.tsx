import { Navigate, useParams } from 'react-router-dom';
import { log } from '../lib/log';
import { WalletScreen } from '../screens/WalletScreen';
import { SAMPLE_BILLS } from './sample-bills';

interface WalletPreviewProps {
  onBack: () => void;
  onHelp: () => void;
  /** Shorter than the real minute only in tests. */
  seconds?: number;
}

/** DEV ONLY. Shows the wallet screen with sample numbers: /dev/wallet/wallet, /dev/wallet/empty or /dev/wallet/covered. */
export function WalletPreview({ onBack, onHelp, seconds }: WalletPreviewProps) {
  const { tone } = useParams();
  const bill = tone === undefined ? undefined : SAMPLE_BILLS.get(tone);
  if (!bill) return <Navigate to="/" replace />;

  return (
    <WalletScreen
      bill={bill}
      onUnlock={() => {
        log.info('dev.wallet_preview.unlock', 'Unlock pressed on a sample wallet screen');
      }}
      onBack={onBack}
      onHelp={onHelp}
      onExpire={onBack}
      {...(seconds !== undefined ? { seconds } : {})}
    />
  );
}
