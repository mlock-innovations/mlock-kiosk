import { log } from '../lib/log';
import { KIOSK_VERSION } from '../version';
import { createKioskSettingsApi } from './kiosk-settings-api';

/**
 * The kiosk's connection for reading its settings (support number, idle time) from the server.
 * Same address rules as the main connection: relative, with the login added outside this page.
 */
export const defaultKioskSettingsApi = createKioskSettingsApi({
  baseUrl: '/api/v1',
  fetchImpl: (url, init) => fetch(url, init),
  logger: log.child({ component: 'kiosk-settings-api' }),
  appVersion: KIOSK_VERSION,
});
