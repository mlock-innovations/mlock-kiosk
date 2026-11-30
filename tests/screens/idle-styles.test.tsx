import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { IdleScreen } from '../../src/screens/IdleScreen';

// What the idle screen shows, chosen in the admin panel: the three-step animation, the big logo, or rotating messages.

const MESSAGES = ['Lockers open 24 hours', 'Scan the QR to get the app', 'Ask at the counter if you need help'];
const STEP_1_TITLE = 'Store your bag';
const TAGLINE = "India's Smart Locker Station";
const TOUCH = 'Touch anywhere to start';
const QR_LABEL = 'Scan to get the MLock app';
const QR_ADDRESS = 'https://example.com/get-app';

interface Options {
  mode?: string;
  messages?: readonly string[];
  stepSeconds?: number;
  appUrl?: string | null;
  videoSrc?: string | null;
  videoFullScreen?: boolean;
  showQr?: boolean;
}

function renderScreen(onWake: () => void, options: Options = {}) {
  render(
    <LanguageProvider>
      <IdleScreen onWake={onWake} {...options} />
    </LanguageProvider>,
  );
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('the idle screen styles', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('the animation', () => {
    it('is what shows when no style is given', () => {
      renderScreen(vi.fn());

      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
    });

    it('is what shows when the style is the animation', () => {
      renderScreen(vi.fn(), { mode: 'animation', messages: MESSAGES });

      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
      expect(screen.queryByText(MESSAGES[0] as string)).toBeNull();
    });

    it('is what shows for a style this kiosk does not know', () => {
      renderScreen(vi.fn(), { mode: 'hologram', messages: MESSAGES });

      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
    });
  });

  describe('the logo', () => {
    it('shows the big logo and the tagline instead of the three steps', () => {
      renderScreen(vi.fn(), { mode: 'logo' });

      expect(screen.getByAltText('MLock')).toBeTruthy();
      expect(screen.getByText(TAGLINE)).toBeTruthy();
      expect(screen.queryByText(STEP_1_TITLE)).toBeNull();
      expect(screen.getByRole('button', { name: TOUCH })).toBeTruthy();
    });

    it('does not change by itself', () => {
      renderScreen(vi.fn(), { mode: 'logo' });

      advance(60_000);

      expect(screen.getByText(TAGLINE)).toBeTruthy();
      expect(screen.queryByText(STEP_1_TITLE)).toBeNull();
    });
  });

  describe('the messages', () => {
    it('shows the first message alone, instead of the three steps', () => {
      renderScreen(vi.fn(), { mode: 'messages', messages: MESSAGES });

      expect(screen.getByText(MESSAGES[0] as string)).toBeTruthy();
      expect(screen.queryByText(MESSAGES[1] as string)).toBeNull();
      expect(screen.queryByText(STEP_1_TITLE)).toBeNull();
      expect(screen.getByRole('button', { name: TOUCH })).toBeTruthy();
    });

    it('moves to the next message every 6 seconds and loops', () => {
      renderScreen(vi.fn(), { mode: 'messages', messages: MESSAGES });

      advance(5_999);
      expect(screen.getByText(MESSAGES[0] as string)).toBeTruthy();

      advance(1);
      expect(screen.getByText(MESSAGES[1] as string)).toBeTruthy();
      expect(screen.queryByText(MESSAGES[0] as string)).toBeNull();

      advance(6_000);
      expect(screen.getByText(MESSAGES[2] as string)).toBeTruthy();

      advance(6_000);
      expect(screen.getByText(MESSAGES[0] as string)).toBeTruthy();
    });

    it('uses the step time it is given', () => {
      renderScreen(vi.fn(), { mode: 'messages', messages: MESSAGES, stepSeconds: 2 });

      advance(2_000);

      expect(screen.getByText(MESSAGES[1] as string)).toBeTruthy();
    });

    it('stays on a single message', () => {
      renderScreen(vi.fn(), { mode: 'messages', messages: [MESSAGES[0] as string] });

      advance(60_000);

      expect(screen.getByText(MESSAGES[0] as string)).toBeTruthy();
    });

    it('shows the animation when there are no messages, so the screen is never blank', () => {
      renderScreen(vi.fn(), { mode: 'messages', messages: [] });

      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
    });
  });

  describe('the video', () => {
    function mountWith(options: Options) {
      return render(
        <LanguageProvider>
          <IdleScreen onWake={vi.fn()} {...options} />
        </LanguageProvider>,
      );
    }

    function videoOf(container: HTMLElement): HTMLVideoElement | null {
      return container.querySelector('video');
    }

    it('plays the kiosk own copy, muted and looping, filling the whole screen', () => {
      const { container } = mountWith({ mode: 'video', videoSrc: 'blob:copy-1' });

      const video = videoOf(container);
      expect(video).not.toBeNull();
      expect(video?.getAttribute('src')).toBe('blob:copy-1');
      expect(video?.loop).toBe(true);
      expect(video?.muted).toBe(true);
      expect(video?.autoplay).toBe(true);
      expect(video?.className).toContain('object-cover');
    });

    it('shows neither the three steps nor the logo header while the video plays', () => {
      const { container } = mountWith({ mode: 'video', videoSrc: 'blob:copy-1' });

      expect(videoOf(container)).not.toBeNull();
      expect(screen.queryByText(STEP_1_TITLE)).toBeNull();
      expect(screen.queryByAltText('MLock')).toBeNull();
    });

    it('keeps the Touch to start button and the QR code on a panel over the video', () => {
      const { container } = mountWith({ mode: 'video', videoSrc: 'blob:copy-1', appUrl: QR_ADDRESS });

      expect(videoOf(container)).not.toBeNull();
      expect(screen.getByText(TOUCH)).toBeTruthy();
      expect(screen.getAllByText(QR_LABEL).length).toBeGreaterThan(0);
    });

    it('shows the video with nothing over it when it is set to full screen', () => {
      const { container } = mountWith({ mode: 'video', videoSrc: 'blob:copy-1', appUrl: QR_ADDRESS, videoFullScreen: true });

      expect(videoOf(container)).not.toBeNull();
      expect(screen.queryByText(TOUCH)).toBeNull();
      expect(screen.queryAllByText(QR_LABEL)).toHaveLength(0);
    });

    it('still wakes the kiosk on a touch anywhere when the video is full screen', () => {
      const onWake = vi.fn();
      render(
        <LanguageProvider>
          <IdleScreen onWake={onWake} mode="video" videoSrc="blob:copy-1" videoFullScreen />
        </LanguageProvider>,
      );

      fireEvent.click(screen.getByRole('button', { name: TOUCH }));

      expect(onWake).toHaveBeenCalledTimes(1);
    });

    it('ignores the full-screen setting when another style is chosen', () => {
      mountWith({ mode: 'logo', videoSrc: 'blob:copy-1', appUrl: QR_ADDRESS, videoFullScreen: true });

      expect(screen.getByText(TOUCH)).toBeTruthy();
      expect(screen.getAllByText(QR_LABEL).length).toBeGreaterThan(0);
    });

    it('still shows the animation with its panel when the video is full screen but has not arrived', () => {
      const { container } = mountWith({ mode: 'video', videoSrc: null, videoFullScreen: true });

      expect(videoOf(container)).toBeNull();
      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
      expect(screen.getByText(TOUCH)).toBeTruthy();
    });

    it('shows the animation until the kiosk has its own copy, so the screen is never blank', () => {
      const none = mountWith({ mode: 'video', videoSrc: null });
      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
      expect(videoOf(none.container)).toBeNull();
      none.unmount();

      const empty = mountWith({ mode: 'video', videoSrc: '' });
      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
      expect(videoOf(empty.container)).toBeNull();
      empty.unmount();

      const absent = mountWith({ mode: 'video' });
      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
      expect(videoOf(absent.container)).toBeNull();
    });

    it('goes back to the animation when the video cannot be played', () => {
      const { container } = mountWith({ mode: 'video', videoSrc: 'blob:copy-1' });

      fireEvent.error(videoOf(container) as HTMLVideoElement);

      expect(videoOf(container)).toBeNull();
      expect(screen.getByText(STEP_1_TITLE)).toBeTruthy();
    });

    it('gives a new video its chance after one failed', () => {
      const view = mountWith({ mode: 'video', videoSrc: 'blob:copy-1' });
      fireEvent.error(videoOf(view.container) as HTMLVideoElement);

      view.rerender(
        <LanguageProvider>
          <IdleScreen onWake={vi.fn()} mode="video" videoSrc="blob:copy-2" />
        </LanguageProvider>,
      );

      expect(videoOf(view.container)?.getAttribute('src')).toBe('blob:copy-2');
    });

    it('ignores the video when another style is chosen', () => {
      const { container } = mountWith({ mode: 'logo', videoSrc: 'blob:copy-1' });

      expect(videoOf(container)).toBeNull();
      expect(screen.getByAltText('MLock')).toBeTruthy();
    });
  });

  describe('every style', () => {
    const STYLES: ReadonlyArray<readonly [string, Options]> = [
      ['the animation', {}],
      ['the logo', { mode: 'logo' }],
      ['the messages', { mode: 'messages', messages: MESSAGES }],
      ['the video', { mode: 'video', videoSrc: 'blob:copy-1' }],
    ];

    it.each(STYLES)('wakes the kiosk with one touch anywhere, in %s', (_name, options) => {
      const onWake = vi.fn();
      renderScreen(onWake, options);

      fireEvent.click(screen.getByRole('button', { name: TOUCH }));

      expect(onWake).toHaveBeenCalledTimes(1);
    });

    it.each(STYLES.slice(1))('still shows the QR code, in %s', (_name, options) => {
      renderScreen(vi.fn(), { ...options, appUrl: QR_ADDRESS });

      expect(screen.getAllByText(QR_LABEL).length).toBeGreaterThan(0);
      expect(screen.queryByText(STEP_1_TITLE)).toBeNull();
    });

    it.each(STYLES)('shows the QR code when nothing says otherwise, in %s', (_name, options) => {
      renderScreen(vi.fn(), { ...options, appUrl: QR_ADDRESS });

      expect(screen.getAllByText(QR_LABEL).length).toBeGreaterThan(0);
    });

    it.each(STYLES)('hides the QR code but keeps the touch button when the QR code is switched off, in %s', (_name, options) => {
      renderScreen(vi.fn(), { ...options, appUrl: QR_ADDRESS, showQr: false });

      expect(screen.queryAllByText(QR_LABEL)).toHaveLength(0);
      expect(screen.getByText(TOUCH)).toBeTruthy();
    });

    it.each(STYLES)('still wakes the kiosk with one touch when the QR code is switched off, in %s', (_name, options) => {
      const onWake = vi.fn();
      renderScreen(onWake, { ...options, appUrl: QR_ADDRESS, showQr: false });

      fireEvent.click(screen.getByRole('button', { name: TOUCH }));

      expect(onWake).toHaveBeenCalledTimes(1);
    });

    it('shows nothing at all over a full-screen video, whatever the QR setting says', () => {
      const { container } = render(
        <LanguageProvider>
          <IdleScreen onWake={vi.fn()} mode="video" videoSrc="blob:copy-1" appUrl={QR_ADDRESS} videoFullScreen showQr />
        </LanguageProvider>,
      );

      expect(container.querySelector('video')).not.toBeNull();
      expect(screen.queryAllByText(QR_LABEL)).toHaveLength(0);
      expect(screen.queryByText(TOUCH)).toBeNull();
    });
  });
});
