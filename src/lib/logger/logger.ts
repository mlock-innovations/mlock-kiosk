import { redactRecord } from './redact';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_ORDER: Readonly<Record<LogLevel, number>> = { debug: 10, info: 20, warn: 30, error: 40 };
const DEFAULT_BUFFER_SIZE = 200;

export interface LogEntry {
  readonly time: string;
  readonly level: LogLevel;
  readonly event: string;
  readonly message: string;
  readonly context: Readonly<Record<string, unknown>>;
}

export type LogSink = (entry: LogEntry) => void;

export interface LoggerOptions {
  readonly sinks: readonly LogSink[];
  readonly minLevel: LogLevel;
  readonly now?: () => Date;
  readonly bufferSize?: number;
  readonly base?: Readonly<Record<string, unknown>>;
}

type LogMethod = (event: string, message: string, context?: Record<string, unknown>) => void;

export interface Logger {
  readonly debug: LogMethod;
  readonly info: LogMethod;
  readonly warn: LogMethod;
  readonly error: LogMethod;
  /** A logger that adds the given context to every entry it writes. */
  child(extra: Readonly<Record<string, unknown>>): Logger;
  /** The most recent entries, oldest first. */
  recent(): readonly LogEntry[];
}

export function createLogger(options: LoggerOptions): Logger {
  const buffer: LogEntry[] = [];
  const capacity = options.bufferSize ?? DEFAULT_BUFFER_SIZE;
  const now = options.now ?? (() => new Date());

  function build(base: Readonly<Record<string, unknown>>): Logger {
    function write(level: LogLevel, event: string, message: string, context?: Record<string, unknown>): void {
      if (LEVEL_ORDER[level] < LEVEL_ORDER[options.minLevel]) return;
      const entry: LogEntry = {
        time: now().toISOString(),
        level,
        event,
        message,
        context: redactRecord({ ...base, ...context }),
      };
      buffer.push(entry);
      if (buffer.length > capacity) buffer.shift();
      for (const sink of options.sinks) {
        try {
          sink(entry);
        } catch {
          // A broken log destination must never break the kiosk screen.
        }
      }
    }

    return {
      debug: (event, message, context) => write('debug', event, message, context),
      info: (event, message, context) => write('info', event, message, context),
      warn: (event, message, context) => write('warn', event, message, context),
      error: (event, message, context) => write('error', event, message, context),
      child: (extra) => build({ ...base, ...extra }),
      recent: () => [...buffer],
    };
  }

  return build(options.base ?? {});
}
