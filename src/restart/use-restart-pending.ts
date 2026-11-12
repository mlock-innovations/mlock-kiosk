import { useState } from 'react';

/**
 * Whether an admin has asked the kiosks to restart since this page started.
 *
 * The server keeps one number and raises it for every request. The first number this page sees is its starting point, and
 * a higher one later means a restart was asked for. Once seen, the request stays until the page restarts, and a restart
 * brings a fresh page whose starting point is the new number, so a kiosk can never restart itself in a loop.
 * A missing number (an older server, or a bad answer) is never a request.
 */
export function useRestartPending(restartNumber: number | null): boolean {
  const [baseline, setBaseline] = useState<number | null>(null);
  const [pending, setPending] = useState(false);

  if (restartNumber !== null) {
    if (baseline === null) {
      setBaseline(restartNumber);
    } else if (restartNumber > baseline && !pending) {
      setPending(true);
    }
  }

  return pending;
}
