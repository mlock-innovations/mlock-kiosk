import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KioskStage } from '../../src/components/KioskStage';

function setWindowSize(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true, writable: true });
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true, writable: true });
}

describe('KioskStage', () => {
  afterEach(() => {
    setWindowSize(1024, 768);
  });

  it('renders its children on an 800 by 1280 canvas at scale 1 on the real screen size', () => {
    setWindowSize(800, 1280);
    render(
      <KioskStage>
        <p>hello kiosk</p>
      </KioskStage>,
    );
    const stage = screen.getByTestId('kiosk-stage');
    expect(stage.style.width).toBe('800px');
    expect(stage.style.height).toBe('1280px');
    expect(stage.style.transform).toContain('scale(1)');
    expect(screen.getByText('hello kiosk')).toBeTruthy();
  });

  it('scales the canvas to fit a different window and follows window resizes', () => {
    setWindowSize(1600, 2560);
    render(<KioskStage>content</KioskStage>);
    const stage = screen.getByTestId('kiosk-stage');
    expect(stage.style.transform).toContain('scale(2)');

    act(() => {
      setWindowSize(400, 640);
      window.dispatchEvent(new Event('resize'));
    });
    expect(stage.style.transform).toContain('scale(0.5)');
  });
});
