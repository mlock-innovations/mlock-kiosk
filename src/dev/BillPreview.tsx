import { Navigate, useParams } from 'react-router-dom';
import { log } from '../lib/log';
import { BookingScreen } from '../screens/BookingScreen';
import { SAMPLE_BILLS } from './sample-bills';

interface BillPreviewProps {
  onBack: () => void;
  onHelp: () => void;
}

/** DEV ONLY. Shows the bill screen with sample numbers: /dev/bill/paid, /dev/bill/wallet or /dev/bill/empty. */
export function BillPreview({ onBack, onHelp }: BillPreviewProps) {
  const { tone } = useParams();
  const bill = tone === undefined ? undefined : SAMPLE_BILLS.get(tone);
  if (!bill) return <Navigate to="/" replace />;

  return (
    <BookingScreen
      bill={bill}
      onContinue={() => {
        log.info('dev.bill_preview.continue', 'Continue pressed on a sample bill');
      }}
      onBack={onBack}
      onHelp={onHelp}
    />
  );
}
