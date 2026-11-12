import { log } from '../lib/log';
import { createKioskApi } from './kiosk-api';

/**
 * The kiosk's connection to the server. Addresses are relative: on the kiosk, Nginx forwards /api to the
 * server and adds the kiosk's secret login, so the secret never reaches this page.
 */
export const defaultKioskApi = createKioskApi({
  baseUrl: '/api/v1',
  fetchImpl: (url, init) => fetch(url, init),
  logger: log.child({ component: 'kiosk-api' }),
});
