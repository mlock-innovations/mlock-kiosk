import { MemoryRouter } from 'react-router-dom';
import { defaultKioskApi } from './api/default-kiosk-api';
import { defaultKioskConnectionApi } from './api/default-kiosk-connection-api';
import { defaultKioskSettingsApi } from './api/default-kiosk-settings-api';
import { config } from './config';
import { ConnectionGate } from './connection/ConnectionGate';
import { OFFLINE_MODE } from './connection/offline-mode';
import { resolveConnectionState } from './connection/resolve-connection-state';
import { useKioskConnection } from './connection/use-kiosk-connection';
import { HELP_IDLE_SECONDS, IDLE_START_SECONDS, QUIET_IDLE_SECONDS } from './flow/use-idle-start';
import { MIN_SEARCH_MS } from './flow/use-retrieval-flow';
import { LanguageProvider } from './i18n/LanguageProvider';
import { initialPath } from './lib/dev-preview';
import { RestartWhenIdle } from './restart/RestartWhenIdle';
import { useRestartPending } from './restart/use-restart-pending';
import { KioskRoutes } from './routes/KioskRoutes';
import { useKioskSettings, type KioskSettingsFallback } from './settings/use-kiosk-settings';
import { getDefaultVideoStore } from './video/default-video-store';
import { useIdleVideo } from './video/use-idle-video';

/** What the kiosk uses until the server answers, and whenever it cannot be reached. */
const BUILT_IN_SETTINGS: KioskSettingsFallback = {
  supportPhone: config.supportPhone,
  appQrUrl: config.appLandingUrl,
  idleVideoFullScreen: false,
  idleShowQr: true,
  idleStartSeconds: IDLE_START_SECONDS,
  quietIdleSeconds: QUIET_IDLE_SECONDS,
  helpIdleSeconds: HELP_IDLE_SECONDS,
  idleMode: 'animation',
  idleMessages: [],
  idleVideo: null,
  restartNumber: null,
};

export default function App() {
  const settings = useKioskSettings(defaultKioskSettingsApi, BUILT_IN_SETTINGS);
  // Asked for in the admin panel. The restart itself waits for the idle screen, so nobody is cut off in the middle of a visit.
  const restartPending = useRestartPending(settings.restartNumber);
  // The kiosk plays its own checked copy of the video, never the server's. Only the video style needs one.
  const idleVideoSrc = useIdleVideo(getDefaultVideoStore(), settings.idleMode === 'video' ? settings.idleVideo : null);
  // Whether the server can be reached. A real kiosk always uses the real answer; while developing, the address can
  // force one for looking at each screen (add ?connection=offline or ?connection=unauthorized).
  const realConnection = useKioskConnection(defaultKioskConnectionApi);
  const connection = resolveConnectionState({ real: realConnection, isDev: import.meta.env.DEV, search: window.location.search });

  return (
    <LanguageProvider>
      <ConnectionGate state={connection} offlineMode={OFFLINE_MODE}>
        <MemoryRouter initialEntries={[initialPath(import.meta.env.DEV, window.location.pathname)]}>
          <RestartWhenIdle pending={restartPending} />
          <KioskRoutes
            startRetrieval={defaultKioskApi.startRetrieval}
            getBill={defaultKioskApi.getBill}
            checkout={defaultKioskApi.checkout}
            minSearchMs={MIN_SEARCH_MS}
            devPreview={import.meta.env.DEV}
            idleSeconds={settings.idleStartSeconds}
            quietIdleSeconds={settings.quietIdleSeconds}
            helpIdleSeconds={settings.helpIdleSeconds}
            idleMode={settings.idleMode}
            idleMessages={settings.idleMessages}
            idleVideoSrc={idleVideoSrc}
            idleVideoFullScreen={settings.idleVideoFullScreen}
            idleShowQr={settings.idleShowQr}
            supportPhone={settings.supportPhone}
            appLandingUrl={settings.appQrUrl}
          />
        </MemoryRouter>
      </ConnectionGate>
    </LanguageProvider>
  );
}
