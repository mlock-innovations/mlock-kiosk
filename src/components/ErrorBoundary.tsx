import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';
import type { Logger } from '../lib/logger/logger';
import { CrashNotice } from './CrashNotice';

const RECOVERY_DELAY_MS = 3000;
const CRASH_WINDOW_MS = 60_000;
const MAX_CRASHES_IN_WINDOW = 3;

interface ErrorBoundaryProps {
  children: ReactNode;
  logger: Logger;
  /** Reloads the whole page. Only replaced in tests. */
  reload?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  /** Changes after every recovery so the children start again from scratch. */
  attempt: number;
}

function reloadPage(): void {
  window.location.reload();
}

/**
 * Catches a crashed screen, logs it, shows a calm notice and restarts the app.
 * If the app crashes 3 times within a minute it reloads the whole page instead.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, attempt: 0 };

  private crashTimes: number[] = [];
  private recoveryTimer: ReturnType<typeof setTimeout> | undefined;

  static getDerivedStateFromError(): Pick<ErrorBoundaryState, 'hasError'> {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    const now = Date.now();
    this.crashTimes = [...this.crashTimes.filter((time) => now - time < CRASH_WINDOW_MS), now];

    this.props.logger.error('ui.render_crash', error.message, {
      stack: error.stack,
      componentStack: info.componentStack,
      crashesInLastMinute: this.crashTimes.length,
    });

    if (this.crashTimes.length >= MAX_CRASHES_IN_WINDOW) {
      this.props.logger.error('ui.crash_loop_reload', 'Repeated crashes, reloading the page');
      (this.props.reload ?? reloadPage)();
      return;
    }

    clearTimeout(this.recoveryTimer);
    this.recoveryTimer = setTimeout(() => {
      this.setState((previous) => ({ hasError: false, attempt: previous.attempt + 1 }));
    }, RECOVERY_DELAY_MS);
  }

  override componentWillUnmount(): void {
    clearTimeout(this.recoveryTimer);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return <CrashNotice />;
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}
