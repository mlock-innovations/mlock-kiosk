import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QrCode } from '../../src/components/QrCode';

const VALUE = 'https://mlock.example/get-app';
const LABEL = 'Scan to get the MLock app';

function pathOf(container: HTMLElement): string {
  return container.querySelector('path')?.getAttribute('d') ?? '';
}

describe('QrCode', () => {
  it('draws a labelled picture of the code', () => {
    render(<QrCode value={VALUE} label={LABEL} />);

    expect(screen.getByRole('img', { name: LABEL })).toBeTruthy();
  });

  it('is a square with the standard blank border, sized by the QR rule', () => {
    const { container } = render(<QrCode value={VALUE} label={LABEL} />);

    const match = /^0 0 (\d+) (\d+)$/.exec(container.querySelector('svg')?.getAttribute('viewBox') ?? '');
    expect(match).not.toBeNull();
    expect(match?.[1]).toBe(match?.[2]);
    const squares = Number(match?.[1]) - 8;
    expect(squares).toBeGreaterThanOrEqual(21);
    expect((squares - 17) % 4).toBe(0);
  });

  it('starts with the corner marker every QR code has', () => {
    const { container } = render(<QrCode value={VALUE} label={LABEL} />);

    expect(pathOf(container)).toContain('M4,4h1v1h-1z');
  });

  it('draws the same code for the same address and another code for another address', () => {
    const first = render(<QrCode value={VALUE} label={LABEL} />);
    const again = render(<QrCode value={VALUE} label={LABEL} />);
    const other = render(<QrCode value="https://mlock.example/other" label={LABEL} />);

    expect(pathOf(first.container)).toBe(pathOf(again.container));
    expect(pathOf(first.container)).not.toBe(pathOf(other.container));
  });

  it('draws nothing when there is no address', () => {
    const { container } = render(<QrCode value="" label={LABEL} />);

    expect(container.querySelector('svg')).toBeNull();
  });

  it('draws nothing, instead of breaking, when the address is too long to encode', () => {
    const { container } = render(<QrCode value={'a'.repeat(5000)} label={LABEL} />);

    expect(container.querySelector('svg')).toBeNull();
  });

  it('uses the size it is given', () => {
    const { container } = render(<QrCode value={VALUE} label={LABEL} size={240} />);

    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('240');
    expect(svg?.getAttribute('height')).toBe('240');
  });
});
