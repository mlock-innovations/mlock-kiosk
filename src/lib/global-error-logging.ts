import type { Logger } from './logger/logger';

function messageOf(value: unknown): string {
  return value instanceof Error ? value.message : String(value);
}

function stackOf(value: unknown): string | undefined {
  return value instanceof Error ? value.stack : undefined;
}

/**
 * Logs errors that happen outside any screen (a failed background task, a script error)
 * so nothing fails silently. Returns a function that removes the listeners again.
 */
export function installGlobalErrorLogging(target: EventTarget, logger: Logger): () => void {
  const onError = (event: Event): void => {
    if (!(event instanceof ErrorEvent)) return;
    logger.error('window.error', event.message || 'Unknown error', {
      source: event.filename,
      line: event.lineno,
      column: event.colno,
      stack: stackOf(event.error),
    });
  };

  const onRejection = (event: Event): void => {
    const reason: unknown = 'reason' in event ? event.reason : undefined;
    logger.error('window.unhandled_rejection', messageOf(reason), { stack: stackOf(reason) });
  };

  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onRejection);

  return () => {
    target.removeEventListener('error', onError);
    target.removeEventListener('unhandledrejection', onRejection);
  };
}
