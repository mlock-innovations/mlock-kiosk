import { log } from '../lib/log';
import { createKioskConnectionApi } from './kiosk-connection-api';

/**
 * The kiosk's connection for checking that the server can be reached (and still accepts this station).
 * Same address rules as the other connections: relative, with the login added outside this page.
 */
export const defaultKioskConnectionApi = createKioskConnectionApi({
  baseUrl: '/api/v1',
  fetchImpl: (url, init) => fetch(url, init),
  logger: log.child({ component: 'kiosk-connection-api' }),
});
