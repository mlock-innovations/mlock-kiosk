import type { OfflineMode } from './ConnectionGate';

/**
 * What a lost connection does to the kiosk screen.
 *
 * 'block': a full-screen "No connection" message. Used today, because every action (finding a booking, paying,
 * opening a locker) needs the server.
 *
 * 'banner': a yellow strip at the top and the kiosk stays usable. Change to this only when the station can unlock
 * lockers on its own without the internet (the edge agent), and test it on a real station first.
 */
export const OFFLINE_MODE: OfflineMode = 'block';
