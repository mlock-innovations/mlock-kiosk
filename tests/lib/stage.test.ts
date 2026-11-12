import { describe, expect, it } from 'vitest';
import { STAGE_HEIGHT, STAGE_WIDTH, computeStagePlacement } from '../../src/lib/stage';

describe('computeStagePlacement', () => {
  it('uses the stage size as exact fit: scale 1, no offset', () => {
    expect(computeStagePlacement(STAGE_WIDTH, STAGE_HEIGHT)).toEqual({ scale: 1, offsetX: 0, offsetY: 0 });
  });

  it('scales up proportionally in a larger window of the same shape', () => {
    expect(computeStagePlacement(1600, 2560)).toEqual({ scale: 2, offsetX: 0, offsetY: 0 });
  });

  it('fits by height and centres sideways in a wide window', () => {
    const placement = computeStagePlacement(1920, 1080);
    expect(placement.scale).toBeCloseTo(0.84375, 5);
    expect(placement.offsetX).toBeCloseTo(622.5, 5);
    expect(placement.offsetY).toBeCloseTo(0, 5);
  });

  it('fits by width and centres vertically in a narrow window', () => {
    const placement = computeStagePlacement(400, 2000);
    expect(placement.scale).toBeCloseTo(0.5, 5);
    expect(placement.offsetX).toBeCloseTo(0, 5);
    expect(placement.offsetY).toBeCloseTo(680, 5);
  });

  it('falls back to scale 1 for unusable window sizes', () => {
    const fallback = { scale: 1, offsetX: 0, offsetY: 0 };
    expect(computeStagePlacement(0, 0)).toEqual(fallback);
    expect(computeStagePlacement(-5, 100)).toEqual(fallback);
    expect(computeStagePlacement(Number.NaN, 100)).toEqual(fallback);
  });
});
