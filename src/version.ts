// The version this build of the kiosk reports to the server, so the admin panel can show which kiosks run an old build.
// It is the "version" in package.json, put in by the build (see vite.config.ts).

/** The same rule the server applies: 1 to 20 letters, digits and . + - . Anything else would be ignored there. */
const VERSION_PATTERN = /^[0-9A-Za-z.+-]{1,20}$/;

declare const __KIOSK_VERSION__: unknown;

/** The version when it is plain enough for the server to accept, otherwise null (nothing is sent). */
export function readKioskVersion(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return VERSION_PATTERN.test(trimmed) ? trimmed : null;
}

/** This build's version, or null when the build did not supply a usable one. */
export const KIOSK_VERSION: string | null = readKioskVersion(typeof __KIOSK_VERSION__ === 'undefined' ? undefined : __KIOSK_VERSION__);
