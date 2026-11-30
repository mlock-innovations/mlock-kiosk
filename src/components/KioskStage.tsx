import { useEffect, useState, type ReactNode } from 'react';
import { STAGE_HEIGHT, STAGE_WIDTH, computeStagePlacement, type StagePlacement } from '../lib/stage';

function readPlacement(): StagePlacement {
  return computeStagePlacement(window.innerWidth, window.innerHeight);
}

interface KioskStageProps {
  children: ReactNode;
}

/**
 * Draws every screen on a fixed 800 by 1280 canvas and scales that canvas to fit
 * the window. On the real kiosk panel the scale is exactly 1, so nothing is resized.
 */
export function KioskStage({ children }: KioskStageProps) {
  const [placement, setPlacement] = useState<StagePlacement>(readPlacement);

  useEffect(() => {
    const update = (): void => {
      setPlacement(readPlacement());
    };
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        data-testid="kiosk-stage"
        className="absolute top-0 left-0 overflow-hidden bg-white"
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          transformOrigin: 'top left',
          transform: `translate(${placement.offsetX}px, ${placement.offsetY}px) scale(${placement.scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
