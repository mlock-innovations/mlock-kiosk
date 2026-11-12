import { describe, expect, it } from 'vitest';
import { createLogger, type LogEntry } from '@/lib/logger/logger';

const NOW = new Date('2026-10-26T00:00:00.000Z');

function collect(minLevel: 'debug' | 'info' | 'warn' | 'error' = 'debug') {
  const entries: LogEntry[] = [];
  const logger = createLogger({ sinks: [(entry) => entries.push(entry)], minLevel, now: () => NOW });
  return { entries, logger };
}

describe('createLogger', () => {
  it('writes a structured entry', () => {
    const { entries, logger } = collect();
    logger.info('retrieve.started', 'Retrieve flow started', { stationId: 's1' });
    expect(entries).toEqual([
      { time: '2026-10-26T00:00:00.000Z', level: 'info', event: 'retrieve.started', message: 'Retrieve flow started', context: { stationId: 's1' } },
    ]);
  });
  it('skips entries below the minimum level', () => {
    const { entries, logger } = collect('warn');
    logger.debug('a', 'a');
    logger.info('b', 'b');
    logger.warn('c', 'c');
    logger.error('d', 'd');
    expect(entries.map((e) => e.event)).toEqual(['c', 'd']);
  });
  it('never writes secrets', () => {
    const { entries, logger } = collect();
    logger.info('pin.entered', 'PIN entered', { pin: '123456', phone: '+919826080407' });
    expect(entries[0]?.context).toEqual({ pin: '[redacted]', phone: '•'.repeat(10) + '07' });
  });
  it('child loggers add their context to every entry', () => {
    const { entries, logger } = collect();
    logger.child({ bookingId: 'b1' }).info('x', 'x', { step: 2 });
    expect(entries[0]?.context).toEqual({ bookingId: 'b1', step: 2 });
  });
  it('keeps working when a sink throws', () => {
    const seen: string[] = [];
    const logger = createLogger({
      sinks: [
        () => {
          throw new Error('sink down');
        },
        (entry) => seen.push(entry.event),
      ],
      minLevel: 'debug',
    });
    expect(() => logger.error('e', 'e')).not.toThrow();
    expect(seen).toEqual(['e']);
  });
  it('keeps only the most recent entries', () => {
    const logger = createLogger({ sinks: [], minLevel: 'debug', bufferSize: 2 });
    logger.info('1', '1');
    logger.info('2', '2');
    logger.info('3', '3');
    expect(logger.recent().map((e) => e.event)).toEqual(['2', '3']);
  });
});
