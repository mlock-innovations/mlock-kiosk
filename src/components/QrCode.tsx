import { useMemo, type ReactElement } from 'react';
import { create } from 'qrcode';
import { log } from '../lib/log';

/** The blank border the QR standard asks for, in squares. Phone cameras need it to find the code. */
const QUIET_ZONE = 4;
const DEFAULT_SIZE_PX = 200;

interface QrCodeProps {
  /** What the code opens, for example a web address. */
  value: string;
  /** What a screen reader says about the picture. */
  label: string;
  /** Width and height on screen, in pixels. */
  size?: number;
}

interface Drawing {
  readonly path: string;
  readonly side: number;
}

/** Turns an address into one path made of its dark squares, or null when it cannot be encoded. */
function draw(value: string): Drawing | null {
  if (value === '') return null;
  try {
    const { modules } = create(value, { errorCorrectionLevel: 'M' });
    const squares: string[] = [];
    for (let row = 0; row < modules.size; row += 1) {
      for (let col = 0; col < modules.size; col += 1) {
        if (modules.get(row, col) === 1) {
          squares.push(`M${String(col + QUIET_ZONE)},${String(row + QUIET_ZONE)}h1v1h-1z`);
        }
      }
    }
    return { path: squares.join(''), side: modules.size + QUIET_ZONE * 2 };
  } catch (error) {
    log.warn('qr.encode_failed', 'Could not draw the QR code', { reason: error instanceof Error ? error.message : 'unknown' });
    return null;
  }
}

/** A QR code drawn as one sharp vector shape, so it stays crisp at any size and needs no network. */
export function QrCode({ value, label, size = DEFAULT_SIZE_PX }: QrCodeProps): ReactElement | null {
  const drawing = useMemo(() => draw(value), [value]);
  if (drawing === null) return null;

  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${String(drawing.side)} ${String(drawing.side)}`} width={size} height={size} shapeRendering="crispEdges">
      <rect width={drawing.side} height={drawing.side} fill="#ffffff" />
      <path d={drawing.path} fill="#000000" />
    </svg>
  );
}
