const PREVIEW_PREFIX = '/dev/';

/** While developing, a /dev/... address opens a preview screen directly. A real kiosk always starts at Home. */
export function initialPath(isDevelopment: boolean, pathname: string): string {
  return isDevelopment && pathname.startsWith(PREVIEW_PREFIX) ? pathname : '/';
}
