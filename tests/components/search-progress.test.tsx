import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SearchProgress } from '../../src/components/SearchProgress';

function filledStates(): string[] {
  return Array.from(screen.getByTestId('search-progress').children).flatMap((segment) =>
    segment instanceof HTMLElement ? [segment.dataset.filled ?? ''] : [],
  );
}

describe('SearchProgress', () => {
  it('fills only the first segment at the first step', () => {
    render(<SearchProgress total={3} current={0} />);
    expect(filledStates()).toEqual(['true', 'false', 'false']);
  });

  it('keeps earlier segments filled as the steps advance', () => {
    render(<SearchProgress total={3} current={1} />);
    expect(filledStates()).toEqual(['true', 'true', 'false']);
  });

  it('fills every segment at the last step', () => {
    render(<SearchProgress total={3} current={2} />);
    expect(filledStates()).toEqual(['true', 'true', 'true']);
  });
});
