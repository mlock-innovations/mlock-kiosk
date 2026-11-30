import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { config } from '../config';
import { BillPreview } from '../dev/BillPreview';
import { UnlockedPreview } from '../dev/UnlockedPreview';
import { WalletPreview } from '../dev/WalletPreview';
import { IDLE_START_SECONDS, useIdleStart } from '../flow/use-idle-start';
import {
  useRetrievalFlow,
  type Checkout,
  type GetBill,
  type NoticeKind,
  type RetrievalFlow,
  type StartRetrieval,
} from '../flow/use-retrieval-flow';
import { summarizeBill } from '../lib/bill';
import { BookingScreen } from '../screens/BookingScreen';
import { HelpScreen } from '../screens/HelpScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { IdleScreen } from '../screens/IdleScreen';
import { MobileScreen } from '../screens/MobileScreen';
import { NoticeScreen } from '../screens/NoticeScreen';
import { PinScreen } from '../screens/PinScreen';
import { SearchingScreen } from '../screens/SearchingScreen';
import { UNLOCKED_SECONDS, UnlockedScreen } from '../screens/UnlockedScreen';
import { WALLET_SECONDS, WalletScreen } from '../screens/WalletScreen';

interface KioskRoutesProps {
  startRetrieval: StartRetrieval;
  getBill: GetBill;
  checkout: Checkout;
  /** How long the search animation shows at minimum. */
  minSearchMs: number;
  /** How long the "locker is open" message shows before Home. */
  unlockedSeconds?: number;
  /** How long the payment screen waits for the customer to tap Unlock before going Home. */
  walletSeconds?: number;
  /** How long Home waits untouched before the idle animation starts. */
  idleSeconds?: number;
  /** How long the mobile number, PIN and no-booking notice screens wait untouched. Defaults to twice the Home wait. */
  quietIdleSeconds?: number;
  /** How long the Help screen waits untouched. Defaults to twice the Home wait. */
  helpIdleSeconds?: number;
  /** What the idle screen shows: 'animation', 'logo' or 'messages'. Anything else shows the animation. */
  idleMode?: string;
  /** The lines the 'messages' idle style shows. */
  idleMessages?: readonly string[];
  /** The address of the kiosk's own copy of the idle video, for the 'video' style. Null means there is none to play yet. */
  idleVideoSrc?: string | null;
  /** For the video style: show the video with nothing over it. */
  idleVideoFullScreen?: boolean;
  /** Whether the idle screen draws the app QR code. On by default. */
  idleShowQr?: boolean;
  /** DEV ONLY: turns on the /dev/... preview screens. Never true on a real kiosk. */
  devPreview?: boolean;
  /** The number the Help screen shows. Null means "no number", and the screen asks to contact support instead. Defaults to the number this kiosk was built with. */
  supportPhone?: string | null;
  /** The address the idle screen's QR code opens. Null means no code. Defaults to the address this kiosk was built with. */
  appLandingUrl?: string | null;
}

function renderNotice(kind: NoticeKind, flow: RetrievalFlow, onHelp: () => void): ReactNode {
  switch (kind) {
    case 'locked':
      return (
        <NoticeScreen
          tone="error"
          titleKey="noticeLockedTitle"
          messageKey="noticeLockedMessage"
          primary={{ labelKey: 'backToHome', onPress: flow.goHome }}
          secondary={null}
          onHelp={onHelp}
        />
      );
    case 'no_booking':
      return (
        <NoticeScreen
          tone="warning"
          titleKey="noticeNoBookingTitle"
          messageKey="noticeNoBookingMessage"
          primary={{ labelKey: 'tryAnotherNumber', onPress: flow.startVisit }}
          secondary={{ labelKey: 'backToHome', onPress: flow.goHome }}
          onHelp={onHelp}
        />
      );
    case 'busy':
      return (
        <NoticeScreen
          tone="warning"
          titleKey="noticeBusyTitle"
          messageKey="noticeBusyMessage"
          primary={{ labelKey: 'tryAgain', onPress: flow.tryAgain }}
          secondary={{ labelKey: 'backToHome', onPress: flow.goHome }}
          onHelp={onHelp}
        />
      );
    case 'unavailable':
      return (
        <NoticeScreen
          tone="error"
          titleKey="noticeUnavailableTitle"
          messageKey="noticeUnavailableMessage"
          primary={{ labelKey: 'tryAgain', onPress: flow.tryAgain }}
          secondary={{ labelKey: 'backToHome', onPress: flow.goHome }}
          onHelp={onHelp}
        />
      );
    case 'session_ended':
      return (
        <NoticeScreen
          tone="warning"
          titleKey="noticeSessionEndedTitle"
          messageKey="noticeSessionEndedMessage"
          primary={{ labelKey: 'backToHome', onPress: flow.goHome }}
          secondary={null}
          onHelp={onHelp}
        />
      );
    case 'door_open':
      return (
        <NoticeScreen
          tone="warning"
          titleKey="noticeDoorOpenTitle"
          messageKey="noticeDoorOpenMessage"
          primary={{
            labelKey: 'checkAgain',
            onPress: () => {
              void flow.checkAgain();
            },
          }}
          secondary={{ labelKey: 'backToHome', onPress: flow.goHome }}
          onHelp={onHelp}
        />
      );
    case 'unlock_failed':
      return (
        <NoticeScreen
          tone="error"
          titleKey="noticeUnlockFailedTitle"
          messageKey="noticeUnlockFailedMessage"
          primary={{ labelKey: 'tryAgain', onPress: flow.retryUnlock }}
          secondary={{ labelKey: 'backToHome', onPress: flow.goHome }}
          onHelp={onHelp}
        />
      );
  }
}

interface HomeRouteProps {
  onRetrieve: () => void;
  onHelp: () => void;
  idleSeconds: number;
}

/** Home, plus the wait: once nobody has touched it for a while, the idle animation takes over. */
function HomeRoute({ onRetrieve, onHelp, idleSeconds }: HomeRouteProps) {
  const navigate = useNavigate();
  useIdleStart(idleSeconds, () => {
    navigate('/idle');
  });
  return <HomeScreen onRetrieve={onRetrieve} onHelp={onHelp} />;
}

/** Unless the admin panel says otherwise, the screens with no countdown of their own wait this many times as long as Home before the idle screen starts, because a customer may be looking up a PIN. */
const QUIET_SCREEN_WAIT_FACTOR = 2;

const NO_MESSAGES: readonly string[] = [];

/** Every screen of the kiosk. Any address that does not belong to a visit in progress goes to Home. */
export function KioskRoutes({ startRetrieval, getBill, checkout, minSearchMs, unlockedSeconds = UNLOCKED_SECONDS, walletSeconds = WALLET_SECONDS, idleSeconds = IDLE_START_SECONDS, quietIdleSeconds = idleSeconds * QUIET_SCREEN_WAIT_FACTOR, helpIdleSeconds = idleSeconds * QUIET_SCREEN_WAIT_FACTOR, idleMode = 'animation', idleMessages = NO_MESSAGES, idleVideoSrc = null, idleVideoFullScreen = false, idleShowQr = true, devPreview = false, supportPhone = config.supportPhone, appLandingUrl = config.appLandingUrl }: KioskRoutesProps) {
  const navigate = useNavigate();
  const flow = useRetrievalFlow({ startRetrieval, getBill, checkout, minSearchMs });
  const { session, bill, unlocked } = flow;

  // Mobile number, PIN, Help and a notice with no PIN session have no countdown of their own. The bill, the payment screen,
  // a notice with a live PIN session and the "locker is open" screen already end themselves.
  const { pathname } = useLocation();
  const onQuietScreen = pathname === '/mobile' || pathname === '/pin' || (pathname === '/notice' && session === null);
  useIdleStart(quietIdleSeconds, flow.goIdle, onQuietScreen);
  useIdleStart(helpIdleSeconds, flow.goIdle, pathname === '/help');

  function openHelp(): void {
    navigate('/help');
  }

  return (
    <Routes>
      <Route path="/" element={<HomeRoute onRetrieve={flow.startVisit} onHelp={openHelp} idleSeconds={idleSeconds} />} />
      <Route path="/idle" element={<IdleScreen onWake={flow.goHome} appUrl={appLandingUrl} mode={idleMode} messages={idleMessages} videoSrc={idleVideoSrc} videoFullScreen={idleVideoFullScreen} showQr={idleShowQr} />} />
      <Route path="/mobile" element={<MobileScreen onBack={flow.goHome} onHelp={openHelp} onContinue={flow.submitMobile} />} />
      <Route
        path="/pin"
        element={
          flow.mobileDigits === null ? (
            <Navigate to="/" replace />
          ) : (
            <PinScreen
              onBack={() => {
                navigate('/mobile');
              }}
              onHelp={openHelp}
              onSubmit={(pin) => {
                void flow.submitPin(pin);
              }}
              rejectedPin={flow.rejectedPin}
            />
          )
        }
      />
      <Route path="/searching" element={flow.isSearching ? <SearchingScreen /> : <Navigate to="/" replace />} />
      <Route
        path="/notice"
        element={flow.notice === null ? <Navigate to="/" replace /> : renderNotice(flow.notice, flow, openHelp)}
      />
      <Route
        path="/booking"
        element={
          session === null || bill === null ? (
            <Navigate to="/" replace />
          ) : (
            <BookingScreen bill={bill} onContinue={flow.continueFromBill} onBack={flow.goHome} onHelp={openHelp} />
          )
        }
      />
      <Route
        path="/wallet"
        element={
          session === null || bill === null || !summarizeBill(bill).hasDue ? (
            <Navigate to="/" replace />
          ) : (
            <WalletScreen
              bill={bill}
              onUnlock={() => {
                void flow.unlock();
              }}
              onBack={() => {
                navigate('/booking');
              }}
              onHelp={openHelp}
              onExpire={flow.leaveWalletIfIdle}
              seconds={walletSeconds}
            />
          )
        }
      />
      <Route
        path="/unlocked"
        element={
          unlocked === null ? <Navigate to="/" replace /> : <UnlockedScreen lockerNumber={unlocked.lockerNumber} onDone={flow.goHome} seconds={unlockedSeconds} />
        }
      />
      {devPreview ? <Route path="/dev/bill/:tone" element={<BillPreview onBack={flow.goHome} onHelp={openHelp} />} /> : null}
      {devPreview ? <Route path="/dev/wallet/:tone" element={<WalletPreview onBack={flow.goHome} onHelp={openHelp} seconds={walletSeconds} />} /> : null}
      {devPreview ? <Route path="/dev/unlocked" element={<UnlockedPreview />} /> : null}
      {devPreview ? <Route path="/dev/idle" element={<IdleScreen onWake={flow.goHome} appUrl={appLandingUrl} mode={idleMode} messages={idleMessages} videoSrc={idleVideoSrc} videoFullScreen={idleVideoFullScreen} showQr={idleShowQr} />} /> : null}
      <Route
        path="/help"
        element={
          <HelpScreen
            onBack={() => {
              navigate(-1);
            }}
            supportPhone={supportPhone}
          />
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
