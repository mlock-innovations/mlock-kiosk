import { z } from 'zod';

/** The longest QR address we accept. Far below what a QR code can hold, so drawing it can never fail. */
const MAX_ADDRESS_LENGTH = 500;

function isWebAddress(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

const phoneSchema = z.string().trim().min(1).max(30);
// Only web addresses: a QR code that opened javascript: or ftp: would be a trap for customers.
const addressSchema = z.string().trim().max(MAX_ADDRESS_LENGTH).refine(isWebAddress);

export interface KioskConfig {
  /** The number shown on the Help screen. Null when none is configured. */
  supportPhone: string | null;
  /** The address the idle screen's QR code opens. Null means no code is shown. */
  appLandingUrl: string | null;
}

/** One optional setting: missing, blank or invalid all mean "not set", and never affect the other settings. */
function readOptional(schema: z.ZodType<string>, value: unknown): string | null {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function loadConfig(env: Record<string, unknown>): KioskConfig {
  return {
    supportPhone: readOptional(phoneSchema, env['VITE_SUPPORT_PHONE']),
    appLandingUrl: readOptional(addressSchema, env['VITE_APP_LANDING_URL']),
  };
}

export const config: KioskConfig = loadConfig(import.meta.env);
