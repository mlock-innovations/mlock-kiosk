import { z } from 'zod';
import type { KioskApiOptions } from './kiosk-api';

const DEFAULT_TIMEOUT_MS = 10_000;

/** Tells the server which restart number this page started with, so the admin panel can see which kiosks have restarted. */
const RESTART_NUMBER_HEADER = 'X-Kiosk-Restart-Number';

/** Tells the server which build of the kiosk this is, so the admin panel can show which kiosks run an old one. */
const VERSION_HEADER = 'X-Kiosk-Version';

/** The same limits the server enforces. An answer outside them is not trusted. */
export const IDLE_START_MIN_SECONDS = 10;
export const IDLE_START_MAX_SECONDS = 600;

/** Used for a time the server does not send, which only happens with an older server. */
const QUIET_IDLE_DEFAULT_SECONDS = 60;
const HELP_IDLE_DEFAULT_SECONDS = 60;

/** The same limits for the rotating messages as the server enforces. */
export const IDLE_MESSAGES_MAX_COUNT = 5;
export const IDLE_MESSAGE_MAX_LENGTH = 80;

/** The longest address the app QR code may open. The same limit the server enforces. */
export const APP_QR_URL_MAX_LENGTH = 500;

/** The video of the 'video' idle style, as a kiosk needs it to keep its own copy: where to fetch it, and how to check it. */
export interface KioskIdleVideoRef {
  readonly url: string;
  /** SHA-256 of the file in lowercase hexadecimal. The copy a kiosk keeps is named by it and checked against it. */
  readonly sha256: string;
  readonly bytes: number;
}

/** What the server tells a kiosk about itself: the number for the Help screen and how the idle screen behaves. */
export interface KioskSettings {
  /** Null when the admin has not set one; the kiosk then uses the number it was built with. */
  readonly supportPhone: string | null;
  /** The address the app QR code opens. Null when the admin has not set one, or sends one that cannot be trusted; the kiosk then uses the address it was built with. */
  readonly appQrUrl: string | null;
  /** Whether the 'video' style fills the whole screen with nothing over it. False when the server says anything else, or nothing. */
  readonly idleVideoFullScreen: boolean;
  /** Whether to draw the app QR code on the idle screen. True when the server says anything else, or nothing, so a kiosk never hides it by accident. */
  readonly idleShowQr: boolean;
  readonly idleStartSeconds: number;
  /** The same wait on the mobile number, PIN and no-booking notice screens. */
  readonly quietIdleSeconds: number;
  /** The same wait on the Help screen. */
  readonly helpIdleSeconds: number;
  /** Which idle content to show: 'animation', 'logo' or 'messages'. A kiosk treats any value it does not know as 'animation'. */
  readonly idleMode: string;
  /** The lines the 'messages' style shows, one after another. Empty when none are set. */
  readonly idleMessages: readonly string[];
  /** The video of the 'video' style. Null when the server sends none, or sends one that cannot be trusted. */
  readonly idleVideo: KioskIdleVideoRef | null;
  /** The number that tells kiosks to restart. Null when the server sends none, or sends one that cannot be trusted. */
  readonly restartNumber: number | null;
}

export type GetKioskSettingsOutcome = { readonly kind: 'ok'; readonly settings: KioskSettings } | { readonly kind: 'unavailable' };

/** A video that does not look right is dropped, not trusted: the kiosk then shows the animation. */
const videoSchema = z.object({
  url: z.string().regex(/^https:\/\/\S+$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  bytes: z.number().int().positive(),
});

/** An address that does not look right is dropped, not trusted: the kiosk then uses the one it was built with. */
const appQrUrlSchema = z
  .string()
  .max(APP_QR_URL_MAX_LENGTH)
  .regex(/^https:\/\/\S+$/)
  .nullish()
  .transform((value) => value ?? null)
  .catch(null);

const settingsSchema = z.object({
  success: z.literal(true),
  data: z.object({
    settings: z.object({
      supportPhone: z.string().trim().min(1).max(30).nullable(),
      appQrUrl: appQrUrlSchema,
      idleVideoFullScreen: z.boolean().catch(false),
      idleShowQr: z.boolean().catch(true),
      idleStartSeconds: z.number().int().min(IDLE_START_MIN_SECONDS).max(IDLE_START_MAX_SECONDS),
      quietIdleSeconds: z.number().int().min(IDLE_START_MIN_SECONDS).max(IDLE_START_MAX_SECONDS).default(QUIET_IDLE_DEFAULT_SECONDS),
      helpIdleSeconds: z.number().int().min(IDLE_START_MIN_SECONDS).max(IDLE_START_MAX_SECONDS).default(HELP_IDLE_DEFAULT_SECONDS),
      idleMode: z.string().min(1).max(30),
      idleMessages: z.array(z.string().trim().min(1).max(IDLE_MESSAGE_MAX_LENGTH)).max(IDLE_MESSAGES_MAX_COUNT).default([]),
    }),
    idleVideo: videoSchema.nullish().catch(null),
    restartNumber: z.number().int().min(0).nullish().catch(null),
  }),
});

export interface KioskSettingsApi {
  /** Never throws: any problem is reported as `unavailable`, and the kiosk keeps what it already has. */
  readonly getSettings: () => Promise<GetKioskSettingsOutcome>;
}

export function createKioskSettingsApi(options: KioskApiOptions): KioskSettingsApi {
  const { baseUrl, fetchImpl, logger } = options;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const appVersion = options.appVersion ?? null;
  /**
   * The first restart number the server answered this connection with. The connection lives exactly as long as the
   * page, so a reload starts with nothing here. It is sent back on every later request and never replaced: the number
   * a page started with, not the newest one, is what shows the page has not restarted yet.
   */
  let startedWith: number | null = null;

  async function getSettings(): Promise<GetKioskSettingsOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    try {
      const response = await fetchImpl(`${baseUrl}/kiosk/settings`, {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-store',
        headers: {
          ...(appVersion === null ? {} : { [VERSION_HEADER]: appVersion }),
          ...(startedWith === null ? {} : { [RESTART_NUMBER_HEADER]: String(startedWith) }),
        },
      });
      if (!response.ok) {
        logger.warn('api.get_settings.unexpected', 'Unexpected answer from the server', { status: response.status });
        return { kind: 'unavailable' };
      }
      const body: unknown = await response.json().catch((): unknown => null);
      const parsed = settingsSchema.safeParse(body);
      if (!parsed.success) {
        logger.error('api.get_settings.bad_response', 'The server answer was not understood', {});
        return { kind: 'unavailable' };
      }
      const restartNumber = parsed.data.data.restartNumber ?? null;
      if (startedWith === null) {
        startedWith = restartNumber;
      }
      return {
        kind: 'ok',
        settings: { ...parsed.data.data.settings, idleVideo: parsed.data.data.idleVideo ?? null, restartNumber },
      };
    } catch (error) {
      logger.warn('api.get_settings.failed', 'Could not reach the server', { reason: error instanceof Error ? error.name : 'unknown' });
      return { kind: 'unavailable' };
    } finally {
      clearTimeout(timer);
    }
  }

  return { getSettings };
}
