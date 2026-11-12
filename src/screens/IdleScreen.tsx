import { useEffect, useState, type ReactElement } from 'react';
import logo from '../assets/rect-logo.png';
import { QrCode } from '../components/QrCode';
import type { TranslationKey } from '../i18n/translations';
import { useLanguage } from '../i18n/useLanguage';
import { KeypadIllustration, LockerIllustration, PhoneIllustration } from './IdleIllustrations';

/** How long each of the three steps shows before the next one. */
export const IDLE_STEP_SECONDS = 5;

/** How long each message of the messages style shows before the next one. */
export const IDLE_MESSAGE_SECONDS = 6;

/** Big enough for a phone camera to read from arm's length. */
const QR_SIZE_PX = 180;

interface IdleStep {
  readonly titleKey: TranslationKey;
  readonly bodyKey: TranslationKey;
  readonly Illustration: () => ReactElement;
}

const STEPS: readonly [IdleStep, IdleStep, IdleStep] = [
  { titleKey: 'idleStep1Title', bodyKey: 'idleStep1Body', Illustration: LockerIllustration },
  { titleKey: 'idleStep2Title', bodyKey: 'idleStep2Body', Illustration: PhoneIllustration },
  { titleKey: 'idleStep3Title', bodyKey: 'idleStep3Body', Illustration: KeypadIllustration },
];

const NO_MESSAGES: readonly string[] = [];

type IdleStyle = 'animation' | 'logo' | 'messages' | 'video';

/** The style the admin chose, as long as this kiosk knows it and has something to show for it. Anything else is the animation. */
function chooseStyle(mode: string, messages: readonly string[], hasVideo: boolean): IdleStyle {
  if (mode === 'logo') return 'logo';
  if (mode === 'video' && hasVideo) return 'video';
  if (mode === 'messages' && messages.length > 0) return 'messages';
  return 'animation';
}

interface IdleScreenProps {
  /** Called when someone touches the screen. */
  onWake: () => void;
  /** Seconds between steps (animation) or between messages. Defaults to 5 for the animation and 6 for the messages. */
  stepSeconds?: number;
  /** The address the QR code opens on a customer's phone. Without one, no code is shown. */
  appUrl?: string | null;
  /** What to show: 'animation', 'logo' or 'messages'. Anything else shows the animation. */
  mode?: string;
  /** The lines the 'messages' style shows, one after another. */
  messages?: readonly string[];
  /** The address of the kiosk's own copy of the video, for the 'video' style. Without one, the animation shows. */
  videoSrc?: string | null;
  /** For the 'video' style: show the video with nothing over it. A touch anywhere still wakes the kiosk. Off by default. */
  videoFullScreen?: boolean;
  /** Whether to draw the QR code at all, in every style. On by default. It still needs an address (appUrl) to draw. */
  showQr?: boolean;
}

/**
 * Plays while nobody is using the kiosk. The admin chooses what it shows: a looping three-step story of how MLock works,
 * the big logo, or a few rotating messages. The whole screen is one button, so a touch anywhere wakes it. The touch is the
 * finished click, so it can never also press a button on the screen that comes next.
 */
export function IdleScreen({ onWake, stepSeconds, appUrl = null, mode = 'animation', messages = NO_MESSAGES, videoSrc = null, videoFullScreen = false, showQr = true }: IdleScreenProps) {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  // The address that failed to play. A new address is a new video, so it gets its own try.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const hasVideo = videoSrc !== null && videoSrc !== '' && videoSrc !== failedSrc;
  const style = chooseStyle(mode, messages, hasVideo);
  const count = style === 'animation' ? STEPS.length : style === 'messages' ? messages.length : 0;
  const rotationSeconds = stepSeconds ?? (style === 'messages' ? IDLE_MESSAGE_SECONDS : IDLE_STEP_SECONDS);

  useEffect(() => {
    if (count <= 1) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, rotationSeconds * 1000);
    return () => {
      clearInterval(timer);
    };
  }, [count, rotationSeconds]);

  // The list can get shorter while the screen is showing, so the position never runs past its end.
  const position = count === 0 ? 0 : index % count;
  const step = STEPS[position] ?? STEPS[0];
  const { Illustration } = step;
  // The QR code is drawn only when the admin allows it and there is an address for it to open.
  const qrUrl = showQr ? appUrl : null;

  if (style === 'video') {
    // The video fills the whole screen and its edges are cropped. The QR code and the touch button sit on a white panel over it.
    return (
      <button type="button" aria-label={t('idleTouchToStart')} onClick={onWake} className="relative flex h-full w-full flex-col items-center justify-end overflow-hidden bg-black text-center">
        <video
          src={videoSrc ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          onError={() => {
            setFailedSrc(videoSrc);
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
        {videoFullScreen ? null : (
        <span className="relative flex w-full flex-col items-center gap-6 bg-white px-9 py-8">
          {qrUrl !== null ? (
            <span className="flex flex-col items-center gap-3">
              <QrCode value={qrUrl} label={t('idleScanToGetApp')} size={QR_SIZE_PX} />
              <span className="block text-xl leading-7 text-muted">{t('idleScanToGetApp')}</span>
            </span>
          ) : null}
          <span className="block rounded-4xl border border-line px-8 py-4 text-2xl font-bold text-ink">{t('idleTouchToStart')}</span>
        </span>
        )}
      </button>
    );
  }

  let center: ReactElement;
  if (style === 'logo') {
    center = (
      <span className="flex flex-col items-center gap-8">
        <img src={logo} alt="MLock" className="h-[150px] w-[438px] max-w-none object-contain" />
        <span className="block text-[40px] leading-12 font-bold text-black">{t('smartStation')}</span>
      </span>
    );
  } else if (style === 'messages') {
    center = (
      <span key={position} className="flex max-w-[640px] animate-text-in flex-col items-center">
        <span className="block text-[48px] leading-14 font-bold text-black">{messages[position] ?? ''}</span>
      </span>
    );
  } else {
    center = (
      <span key={position} className="flex animate-text-in flex-col items-center gap-8">
        <Illustration />
        <span className="block text-[40px] leading-12 font-bold text-black">{t(step.titleKey)}</span>
        <span className="block max-w-[620px] text-2xl leading-9 text-muted">{t(step.bodyKey)}</span>
      </span>
    );
  }

  const dotCount = style === 'logo' ? 0 : count;

  return (
    <button type="button" aria-label={t('idleTouchToStart')} onClick={onWake} className="flex h-full w-full flex-col items-center justify-between bg-white px-9 py-15 text-center">
      <span className="flex min-h-[90px] w-full shrink-0 items-center border-b border-line">
        {style === 'logo' ? null : <img src={logo} alt="" className="h-[50px] w-[146px] max-w-none object-contain" />}
      </span>

      {center}

      <span className="flex flex-col items-center gap-8">
        {qrUrl !== null ? (
          <span className="flex flex-col items-center gap-3">
            <QrCode value={qrUrl} label={t('idleScanToGetApp')} size={QR_SIZE_PX} />
            <span className="block text-xl leading-7 text-muted">{t('idleScanToGetApp')}</span>
          </span>
        ) : null}
        {dotCount > 1 ? (
          <span className="flex items-center gap-3" aria-hidden="true">
            {Array.from({ length: dotCount }, (_unused, dot) => (
              <span key={String(dot)} className={dot === position ? 'block h-3 w-10 rounded-full bg-brand' : 'block h-3 w-3 rounded-full bg-line'} />
            ))}
          </span>
        ) : null}
        <span className="block rounded-4xl border border-line px-8 py-4 text-2xl font-bold text-ink">{t('idleTouchToStart')}</span>
      </span>
    </button>
  );
}
