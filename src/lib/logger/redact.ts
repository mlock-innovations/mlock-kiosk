export const REDACTED = '[redacted]';

const MAX_DEPTH = 6;
const SECRET_KEY = /pin|otp|password|passcode|secret|token|authorization|credential/i;
const PHONE_KEY = /phone|mobile/i;

/** Keeps only the last two digits, for example "••••••••••07". Too short to mask meaningfully means hidden. */
export function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 4) return REDACTED;
  return '•'.repeat(digits.length - 2) + digits.slice(-2);
}

function walk(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function') return '[function]';
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (seen.has(value)) return '[circular]';
  if (depth >= MAX_DEPTH) return '[truncated]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => walk(item, depth + 1, seen));
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) out[key] = REDACTED;
    else if (PHONE_KEY.test(key) && typeof item === 'string') out[key] = maskPhone(item);
    else out[key] = walk(item, depth + 1, seen);
  }
  return out;
}

/** A copy of the value that is safe to write to a log: secrets hidden, phones masked, no cycles, bounded depth. */
export function redact(value: unknown): unknown {
  return walk(value, 0, new WeakSet());
}

export function redactRecord(record: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const result = redact(record);
  return typeof result === 'object' && result !== null && !Array.isArray(result) ? (result as Record<string, unknown>) : {};
}
