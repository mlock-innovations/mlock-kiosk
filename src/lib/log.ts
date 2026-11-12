import { consoleSink } from './logger/console-sink';
import { createLogger } from './logger/logger';

// The one logger the whole kiosk uses. Never call console directly anywhere else.
export const log = createLogger({
  sinks: [consoleSink],
  minLevel: import.meta.env.PROD ? 'info' : 'debug',
  base: { app: 'mlock-kiosk' },
});
