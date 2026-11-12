import { z } from 'zod';
import type { Logger } from '../lib/logger/logger';
import type { BookingBill } from '../lib/bill';

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export interface StartRetrievalInput {
  /** The number in the form the server stores: +91 followed by 10 digits. */
  readonly phone: string;
  readonly pin: string;
}

/** Everything that can happen when a customer's number and PIN are checked, as plain answers the screens understand. */
export type StartRetrievalOutcome =
  | { readonly kind: 'started'; readonly sessionToken: string; readonly expiresInSeconds: number; readonly pinIsTemporary: boolean }
  | { readonly kind: 'rejected' }
  | { readonly kind: 'locked' }
  | { readonly kind: 'busy' }
  | { readonly kind: 'no_booking' }
  | { readonly kind: 'unavailable' };

const DEFAULT_TIMEOUT_MS = 10_000;

const startedSchema = z.object({
  success: z.literal(true),
  data: z.object({
    sessionToken: z.string().min(1),
    expiresInSeconds: z.number().int().positive(),
    pinIsTemporary: z.boolean(),
  }),
});

const failureSchema = z.object({
  success: z.literal(false),
  error: z.object({ code: z.string() }),
});

export interface CheckoutResult {
  /** The number of the locker that was unlocked. */
  readonly lockerNumber: string;
  /** Taken from the wallet just now. */
  readonly chargedFromWalletPaise: number;
  /** The part the wallet could not cover; it is now an outstanding charge to pay later in the app. */
  readonly outstandingPaise: number;
  readonly walletBalanceAfterPaise: number;
  /** False when an unlock was already sent earlier for this booking. */
  readonly unlockRequested: boolean;
}

/** What can happen when the bill is asked for. `session_ended` means the PIN session ran out: the customer starts again. */
export type GetBillOutcome =
  | { readonly kind: 'ok'; readonly bill: BookingBill }
  | { readonly kind: 'door_open' }
  | { readonly kind: 'session_ended' }
  | { readonly kind: 'unavailable' };

/** What can happen when the customer unlocks the locker. */
export type CheckoutOutcome =
  | { readonly kind: 'unlocked'; readonly result: CheckoutResult }
  | { readonly kind: 'door_open' }
  | { readonly kind: 'session_ended' }
  | { readonly kind: 'unavailable' };

const paiseSchema = z.number().int().nonnegative();
const minutesSchema = z.number().int().nonnegative();

const billSchema = z.object({
  success: z.literal(true),
  data: z.object({
    lockerNumber: z.string().min(1),
    lockerSize: z.enum(['small', 'medium', 'large', 'phone']),
    checkInAt: z.coerce.date(),
    bookedMinutes: minutesSchema,
    overdueMinutes: minutesSchema,
    ratePerHourPaise: paiseSchema,
    advancePaidPaise: paiseSchema,
    overduePaise: paiseSchema,
    walletBalancePaise: paiseSchema,
  }),
});

const checkoutSchema = z.object({
  success: z.literal(true),
  data: z.object({
    lockerNumber: z.string().min(1),
    chargedFromWalletPaise: paiseSchema,
    outstandingPaise: paiseSchema,
    walletBalanceAfterPaise: paiseSchema,
    unlockRequested: z.boolean(),
  }),
});

const SESSION_HEADER = 'x-kiosk-session';

export interface KioskApiOptions {
  readonly baseUrl: string;
  readonly fetchImpl: FetchFn;
  readonly logger: Logger;
  readonly timeoutMs?: number;
  /** The version of this kiosk build, sent to the server with settings requests. Nothing is sent when it is missing. */
  readonly appVersion?: string | null;
}

export interface KioskApi {
  readonly startRetrieval: (input: StartRetrievalInput) => Promise<StartRetrievalOutcome>;
  /** The customer's bill for the booking their PIN session belongs to. */
  readonly getBill: (sessionToken: string) => Promise<GetBillOutcome>;
  /** Takes any overdue amount (wallet first, the rest becomes an outstanding charge) and unlocks the locker. Safe to repeat. */
  readonly checkout: (sessionToken: string) => Promise<CheckoutOutcome>;
}

function mapFailure(status: number, code: string | null): StartRetrievalOutcome | null {
  if (status === 422 && code === 'KIOSK_CREDENTIALS_INVALID') return { kind: 'rejected' };
  if (status === 429 && code === 'KIOSK_TEMPORARILY_LOCKED') return { kind: 'locked' };
  if (status === 429 && code === 'KIOSK_RATE_LIMITED') return { kind: 'busy' };
  if (status === 404 && code === 'KIOSK_NO_STORED_PHONE') return { kind: 'no_booking' };
  return null;
}

export function createKioskApi(options: KioskApiOptions): KioskApi {
  const { baseUrl, fetchImpl, logger } = options;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function interpret(response: Response): Promise<StartRetrievalOutcome> {
    const body: unknown = await response.json().catch((): unknown => null);

    if (response.ok) {
      const parsed = startedSchema.safeParse(body);
      if (!parsed.success) {
        logger.error('api.start_retrieval.bad_response', 'The server answer was not understood', { status: response.status });
        return { kind: 'unavailable' };
      }
      const { sessionToken, expiresInSeconds, pinIsTemporary } = parsed.data.data;
      return { kind: 'started', sessionToken, expiresInSeconds, pinIsTemporary };
    }

    const failure = failureSchema.safeParse(body);
    const code = failure.success ? failure.data.error.code : null;
    const mapped = mapFailure(response.status, code);
    if (mapped) return mapped;

    logger.warn('api.start_retrieval.unexpected', 'Unexpected answer from the server', { status: response.status, code });
    return { kind: 'unavailable' };
  }

  async function startRetrieval(input: StartRetrievalInput): Promise<StartRetrievalOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    try {
      const response = await fetchImpl(`${baseUrl}/kiosk/retrieval/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: input.phone, pin: input.pin }),
        signal: controller.signal,
        cache: 'no-store',
      });
      return await interpret(response);
    } catch (error) {
      logger.warn('api.start_retrieval.failed', 'Could not reach the server', {
        reason: error instanceof Error ? error.name : 'unknown',
      });
      return { kind: 'unavailable' };
    } finally {
      clearTimeout(timer);
    }
  }

  type SessionAnswer =
    | { readonly kind: 'body'; readonly body: unknown }
    | { readonly kind: 'door_open' }
    | { readonly kind: 'session_ended' }
    | { readonly kind: 'unavailable' };

  /** One request that carries the customer's PIN session. Never logs the session token. */
  async function sessionRequest(method: 'GET' | 'POST', path: string, sessionToken: string, event: string): Promise<SessionAnswer> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    try {
      const response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: { [SESSION_HEADER]: sessionToken },
        signal: controller.signal,
        cache: 'no-store',
      });
      const body: unknown = await response.json().catch((): unknown => null);
      if (response.ok) return { kind: 'body', body };

      const failure = failureSchema.safeParse(body);
      const code = failure.success ? failure.data.error.code : null;
      if (response.status === 401 && code === 'KIOSK_SESSION_INVALID') return { kind: 'session_ended' };
      // The server wants the locker door closed before it shows the bill or unlocks.
      if (response.status === 409 && code === 'DOOR_STILL_OPEN') return { kind: 'door_open' };
      logger.warn(`${event}.unexpected`, 'Unexpected answer from the server', { status: response.status, code });
      return { kind: 'unavailable' };
    } catch (error) {
      logger.warn(`${event}.failed`, 'Could not reach the server', { reason: error instanceof Error ? error.name : 'unknown' });
      return { kind: 'unavailable' };
    } finally {
      clearTimeout(timer);
    }
  }

  async function getBill(sessionToken: string): Promise<GetBillOutcome> {
    const answer = await sessionRequest('GET', '/kiosk/booking', sessionToken, 'api.get_bill');
    if (answer.kind !== 'body') return answer;
    const parsed = billSchema.safeParse(answer.body);
    if (!parsed.success) {
      logger.error('api.get_bill.bad_response', 'The server answer was not understood', {});
      return { kind: 'unavailable' };
    }
    return { kind: 'ok', bill: parsed.data.data };
  }

  async function checkout(sessionToken: string): Promise<CheckoutOutcome> {
    const answer = await sessionRequest('POST', '/kiosk/checkout', sessionToken, 'api.checkout');
    if (answer.kind !== 'body') return answer;
    const parsed = checkoutSchema.safeParse(answer.body);
    if (!parsed.success) {
      logger.error('api.checkout.bad_response', 'The server answer was not understood', {});
      return { kind: 'unavailable' };
    }
    const { lockerNumber, chargedFromWalletPaise, outstandingPaise, walletBalanceAfterPaise, unlockRequested } = parsed.data.data;
    return { kind: 'unlocked', result: { lockerNumber, chargedFromWalletPaise, outstandingPaise, walletBalanceAfterPaise, unlockRequested } };
  }

  return { startRetrieval, getBill, checkout };
}
