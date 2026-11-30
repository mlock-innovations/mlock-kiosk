import '@fontsource-variable/inter';
import '@fontsource-variable/noto-sans-devanagari';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KioskStage } from './components/KioskStage';
import { installGlobalErrorLogging } from './lib/global-error-logging';
import { installKioskLockdown } from './lib/kiosk-lockdown';
import { log } from './lib/log';
import './index.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root is missing from index.html');

installKioskLockdown(document);
installGlobalErrorLogging(window, log);

createRoot(container).render(
  <StrictMode>
    <KioskStage>
      <ErrorBoundary logger={log}>
        <App />
      </ErrorBoundary>
    </KioskStage>
  </StrictMode>,
);
