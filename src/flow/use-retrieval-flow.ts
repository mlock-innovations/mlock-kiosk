import { startTransition, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CheckoutOutcome, CheckoutResult, GetBillOutcome, KioskApi, StartRetrievalInput, StartRetrievalOutcome } from '../api/kiosk-api';
import { summarizeBill, type BookingBill } from '../lib/bill';
import { log } from '../lib/log';
import { toIndianE164 } from '../lib/mobile-number';

/** The search animation shows at least this long, so a fast answer never makes the screen flash. */
export const MIN_SEARCH_MS = 2500;

export type StartRetrieval = (input: StartRetrievalInput) => Promise<StartRetrievalOutcome>;
export type GetBill = KioskApi['getBill'];
export type Checkout = KioskApi['checkout'];
export type NoticeKind = 'locked' | 'no_booking' | 'busy' | 'unavailable' | 'session_ended' | 'unlock_failed' | 'door_open';

export interface RetrievalSession {
  readonly token: string;
  readonly expiresInSeconds: number;
  readonly pinIsTemporary: boolean;
}

interface RetrievalFlowOptions {
  readonly startRetrieval: StartRetrieval;
  readonly getBill: GetBill;
  readonly checkout: Checkout;
  readonly minSearchMs: number;
}

type SearchResult =
  | {
      readonly kind: 'found';
      readonly token: string;
      readonly expiresInSeconds: number;
      readonly pinIsTemporary: boolean;
      readonly bill: BookingBill;
    }
  | {
      readonly kind: 'door_open';
      readonly token: string;
      readonly expiresInSeconds: number;
      readonly pinIsTemporary: boolean;
    }
  | { readonly kind: 'rejected' | 'locked' | 'busy' | 'no_booking' | 'unavailable' };

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Checks the number and PIN, then loads the bill, so the search animation covers both and the bill screen always has its data. */
async function runSearch(start: StartRetrieval, getBill: GetBill, input: StartRetrievalInput): Promise<SearchResult> {
  try {
    const outcome = await start(input);
    if (outcome.kind !== 'started') return { kind: outcome.kind };
    const billOutcome = await getBill(outcome.sessionToken);
    if (billOutcome.kind === 'door_open') {
      // The PIN was right, but the door is still open: keep the session so the customer can check again.
      return { kind: 'door_open', token: outcome.sessionToken, expiresInSeconds: outcome.expiresInSeconds, pinIsTemporary: outcome.pinIsTemporary };
    }
    if (billOutcome.kind !== 'ok') return { kind: 'unavailable' };
    return {
      kind: 'found',
      token: outcome.sessionToken,
      expiresInSeconds: outcome.expiresInSeconds,
      pinIsTemporary: outcome.pinIsTemporary,
      bill: billOutcome.bill,
    };
  } catch (error) {
    log.error('kiosk.start_retrieval.threw', 'The search failed unexpectedly', {
      reason: error instanceof Error ? error.message : 'unknown',
    });
    return { kind: 'unavailable' };
  }
}

async function runGetBill(getBill: GetBill, token: string): Promise<GetBillOutcome> {
  try {
    return await getBill(token);
  } catch (error) {
    log.error('kiosk.get_bill.threw', 'Loading the bill failed unexpectedly', {
      reason: error instanceof Error ? error.message : 'unknown',
    });
    return { kind: 'unavailable' };
  }
}

async function runCheckout(checkout: Checkout, token: string): Promise<CheckoutOutcome> {
  try {
    return await checkout(token);
  } catch (error) {
    log.error('kiosk.checkout.threw', 'The unlock failed unexpectedly', {
      reason: error instanceof Error ? error.message : 'unknown',
    });
    return { kind: 'unavailable' };
  }
}

/**
 * Everything about one customer's visit: what they typed, the server's answers, and which screen comes next.
 *
 * Every change of state that goes together with a change of screen is wrapped in startTransition. The router
 * changes screens as a transition (a lower-priority update); if our state changed first, a screen's guard could
 * see "state changed, screen not yet" and wrongly send the customer Home. One transition applies both together.
 */
export function useRetrievalFlow({ startRetrieval, getBill, checkout, minSearchMs }: RetrievalFlowOptions) {
  const navigate = useNavigate();
  const [mobileDigits, setMobileDigits] = useState<string | null>(null);
  const [rejectedPin, setRejectedPin] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeKind | null>(null);
  const [session, setSession] = useState<RetrievalSession | null>(null);
  const [bill, setBill] = useState<BookingBill | null>(null);
  const [unlocked, setUnlocked] = useState<CheckoutResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  // Counts visits and searches. Anything that finds the counter changed has been cancelled, and its answer is ignored.
  const searchId = useRef(0);
  // True while an unlock request is on its way, so a double tap can never send it twice.
  const unlocking = useRef(false);
  // True while a "check again" request is on its way, so a double tap can never send it twice.
  const checking = useRef(false);

  useEffect(() => {
    const counter = searchId;
    return () => {
      counter.current += 1;
    };
  }, []);

  function clearVisit(): void {
    setMobileDigits(null);
    setRejectedPin(null);
    setNotice(null);
    setSession(null);
    setBill(null);
    setUnlocked(null);
    setIsSearching(false);
  }

  function startVisit(): void {
    searchId.current += 1;
    startTransition(() => {
      clearVisit();
      navigate('/mobile');
    });
  }

  function goHome(): void {
    searchId.current += 1;
    startTransition(() => {
      clearVisit();
      navigate('/');
    });
  }

  /** The customer walked away mid-visit: forget everything they typed and show the idle screen. */
  function goIdle(): void {
    searchId.current += 1;
    startTransition(() => {
      clearVisit();
      navigate('/idle');
    });
  }

  // The latest goHome, so the timer below never runs an old copy.
  const goHomeRef = useRef(goHome);
  useEffect(() => {
    goHomeRef.current = goHome;
  });

  // When the PIN session runs out the server forgets it, so the kiosk sends the customer Home instead of waiting for a
  // tap that would fail. Not while an unlock is on its way (its answer decides what the customer sees), and not once the
  // "locker is open" screen shows (it has its own countdown).
  const sessionToken = session?.token ?? null;
  const sessionSeconds = session?.expiresInSeconds ?? 0;
  useEffect(() => {
    if (sessionToken === null || unlocked !== null) return;
    const timer = setTimeout(() => {
      if (unlocking.current) return;
      log.info('kiosk.session_timeout', 'The PIN session ran out, going Home');
      goHomeRef.current();
    }, sessionSeconds * 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [sessionToken, sessionSeconds, unlocked]);

  function submitMobile(digits: string): void {
    log.info('kiosk.mobile_entered', 'Valid mobile number entered');
    startTransition(() => {
      setMobileDigits(digits);
      setRejectedPin(null);
      navigate('/pin');
    });
  }

  function tryAgain(): void {
    startTransition(() => {
      setNotice(null);
      navigate('/pin', { replace: true });
    });
  }

  /** After a failed unlock: back to the bill with the visit still open, so the customer can press unlock again. */
  function retryUnlock(): void {
    startTransition(() => {
      setNotice(null);
      navigate('/booking', { replace: true });
    });
  }

  async function submitPin(pin: string): Promise<void> {
    if (mobileDigits === null) return;
    const id = searchId.current + 1;
    searchId.current = id;
    startTransition(() => {
      setRejectedPin(null);
      setNotice(null);
      setIsSearching(true);
      navigate('/searching');
    });

    const input: StartRetrievalInput = { phone: toIndianE164(mobileDigits), pin };
    const [result] = await Promise.all([runSearch(startRetrieval, getBill, input), wait(minSearchMs)]);
    if (searchId.current !== id) return;

    startTransition(() => {
      setIsSearching(false);
      switch (result.kind) {
        case 'found':
          setSession({ token: result.token, expiresInSeconds: result.expiresInSeconds, pinIsTemporary: result.pinIsTemporary });
          setBill(result.bill);
          navigate('/booking', { replace: true });
          return;
        case 'door_open':
          setSession({ token: result.token, expiresInSeconds: result.expiresInSeconds, pinIsTemporary: result.pinIsTemporary });
          setNotice('door_open');
          navigate('/notice', { replace: true });
          return;
        case 'rejected':
          setRejectedPin(pin);
          navigate('/pin', { replace: true });
          return;
        case 'locked':
        case 'no_booking':
        case 'busy':
        case 'unavailable':
          setNotice(result.kind);
          navigate('/notice', { replace: true });
          return;
      }
    });
  }

  /** The payment screen's minute is up: back to Home, unless an unlock is already on its way (its answer decides what happens). */
  function leaveWalletIfIdle(): void {
    if (unlocking.current) return;
    log.info('kiosk.wallet_timeout', 'The payment screen timed out, going Home');
    goHome();
  }

  /** Takes any overdue amount (wallet first) and unlocks the locker. Sends one request however many times it is tapped. */
  async function unlock(): Promise<void> {
    if (session === null || unlocking.current) return;
    unlocking.current = true;
    const id = searchId.current;
    try {
      const outcome = await runCheckout(checkout, session.token);
      if (searchId.current !== id) return;
      startTransition(() => {
        switch (outcome.kind) {
          case 'unlocked':
            setUnlocked(outcome.result);
            navigate('/unlocked', { replace: true });
            return;
          case 'session_ended':
            setNotice('session_ended');
            navigate('/notice', { replace: true });
            return;
          case 'door_open':
            setNotice('door_open');
            navigate('/notice', { replace: true });
            return;
          case 'unavailable':
            setNotice('unlock_failed');
            navigate('/notice', { replace: true });
            return;
        }
      });
    } finally {
      unlocking.current = false;
    }
  }

  /** After "close the door": asks for the bill again with the same PIN session. The bill appears once the door is closed. */
  async function checkAgain(): Promise<void> {
    if (session === null || checking.current) return;
    checking.current = true;
    const id = searchId.current;
    try {
      const outcome = await runGetBill(getBill, session.token);
      if (searchId.current !== id) return;
      startTransition(() => {
        switch (outcome.kind) {
          case 'ok':
            setBill(outcome.bill);
            setNotice(null);
            navigate('/booking', { replace: true });
            return;
          case 'door_open':
            return;
          case 'session_ended':
            setNotice('session_ended');
            navigate('/notice', { replace: true });
            return;
          case 'unavailable':
            setNotice('unavailable');
            navigate('/notice', { replace: true });
            return;
        }
      });
    } finally {
      checking.current = false;
    }
  }

  /** Opens the wallet screen with a freshly loaded bill, because overtime keeps growing while the customer reads the first one. */
  async function openWallet(): Promise<void> {
    if (session === null || checking.current) return;
    checking.current = true;
    const id = searchId.current;
    try {
      const outcome = await runGetBill(getBill, session.token);
      if (searchId.current !== id) return;
      startTransition(() => {
        switch (outcome.kind) {
          case 'ok':
            setBill(outcome.bill);
            if (summarizeBill(outcome.bill).hasDue) navigate('/wallet');
            return;
          case 'door_open':
            setNotice('door_open');
            navigate('/notice', { replace: true });
            return;
          case 'session_ended':
            setNotice('session_ended');
            navigate('/notice', { replace: true });
            return;
          case 'unavailable':
            // The earlier bill is still on screen and the server charges the true amount at unlock, so carry on with it.
            navigate('/wallet');
            return;
        }
      });
    } finally {
      checking.current = false;
    }
  }

  /** The big button on the bill: overtime owed goes to the wallet screen first, otherwise the locker unlocks right away. */
  function continueFromBill(): void {
    if (bill === null) return;
    if (summarizeBill(bill).hasDue) {
      void openWallet();
      return;
    }
    void unlock();
  }

  return {
    mobileDigits,
    rejectedPin,
    notice,
    session,
    bill,
    unlocked,
    isSearching,
    startVisit,
    goHome,
    goIdle,
    submitMobile,
    submitPin,
    tryAgain,
    retryUnlock,
    unlock,
    checkAgain,
    leaveWalletIfIdle,
    continueFromBill,
  };
}

export type RetrievalFlow = ReturnType<typeof useRetrievalFlow>;
