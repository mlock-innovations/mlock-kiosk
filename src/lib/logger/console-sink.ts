import type { LogEntry, LogSink } from './logger';

// One JSON line per entry, so the Pi's journal and any log shipper can parse it.
export const consoleSink: LogSink = (entry: LogEntry): void => {
  const line = JSON.stringify(entry);
  switch (entry.level) {
    case 'debug':
      console.debug(line);
      break;
    case 'info':
      console.info(line);
      break;
    case 'warn':
      console.warn(line);
      break;
    case 'error':
      console.error(line);
      break;
  }
};
