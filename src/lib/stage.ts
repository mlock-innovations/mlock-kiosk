/** The kiosk screen is designed on a fixed canvas: the real panel used upright. */
export const STAGE_WIDTH = 800;
export const STAGE_HEIGHT = 1280;

export interface StagePlacement {
  /** Multiply the canvas by this to fit the window. Exactly 1 on the real kiosk. */
  scale: number;
  /** Distance from the window's left edge to the scaled canvas, in pixels. */
  offsetX: number;
  /** Distance from the window's top edge to the scaled canvas, in pixels. */
  offsetY: number;
}

/**
 * Fits the whole canvas inside the window, keeping its shape, and centres it.
 * Unusable window sizes fall back to the unscaled canvas instead of throwing.
 */
export function computeStagePlacement(viewportWidth: number, viewportHeight: number): StagePlacement {
  const usable =
    Number.isFinite(viewportWidth) && Number.isFinite(viewportHeight) && viewportWidth > 0 && viewportHeight > 0;
  if (!usable) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }
  const scale = Math.min(viewportWidth / STAGE_WIDTH, viewportHeight / STAGE_HEIGHT);
  return {
    scale,
    offsetX: (viewportWidth - STAGE_WIDTH * scale) / 2,
    offsetY: (viewportHeight - STAGE_HEIGHT * scale) / 2,
  };
}
