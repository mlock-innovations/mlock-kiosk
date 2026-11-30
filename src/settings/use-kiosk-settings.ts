import { useEffect, useState } from 'react';
import type { KioskIdleVideoRef, KioskSettingsApi } from '../api/kiosk-settings-api';

/** The values the kiosk uses before the server has answered, or when it never does. */
export interface KioskSettingsFallback {
  readonly supportPhone: string | null;
  /** The address the app QR code opens. The server's address is used when it sends one. */
  readonly appQrUrl: string | null;
  /** Whether the video style fills the whole screen with nothing over it. */
  readonly idleVideoFullScreen: boolean;
  /** Whether to draw the app QR code on the idle screen. */
  readonly idleShowQr: boolean;
  readonly idleStartSeconds: number;
  readonly quietIdleSeconds: number;
  readonly helpIdleSeconds: number;
  readonly idleMode: string;
  readonly idleMessages: readonly string[];
  readonly idleVideo: KioskIdleVideoRef | null;
  /** A kiosk restarts, once it is idle, when it sees a higher number than the one it started with. Null until the server says. */
  readonly restartNumber: number | null;
}

/** How often the kiosk re-reads its settings from the server. A change in the admin panel, including a restart, reaches a kiosk within about this long. */
export const SETTINGS_REFRESH_MS = 60 * 1000;

/**
 * The settings the kiosk should use right now.
 * Starts with `fallback`, reads the server once, then again every `refreshMs`.
 * A failed read changes nothing, so the last good values stay on screen.
 */
export function useKioskSettings(
  api: KioskSettingsApi,
  fallback: KioskSettingsFallback,
  refreshMs: number = SETTINGS_REFRESH_MS,
): KioskSettingsFallback {
  const [current, setCurrent] = useState<KioskSettingsFallback>(fallback);
  const fallbackPhone = fallback.supportPhone;
  const fallbackQrUrl = fallback.appQrUrl;

  useEffect(() => {
    let active = true;

    async function load(): Promise<void> {
      const outcome = await api.getSettings();
      if (!active || outcome.kind !== 'ok') {
        return;
      }
      const { supportPhone, appQrUrl, ...fromServer } = outcome.settings;
      setCurrent({ supportPhone: supportPhone ?? fallbackPhone, appQrUrl: appQrUrl ?? fallbackQrUrl, ...fromServer });
    }

    void load();
    const timer = setInterval(() => {
      void load();
    }, refreshMs);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [api, fallbackPhone, fallbackQrUrl, refreshMs]);

  return current;
}
