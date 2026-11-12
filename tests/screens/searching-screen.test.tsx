import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchingScreen } from '../../src/screens/SearchingScreen';
import { renderWithLanguage } from '../helpers/render-with-language';

describe('SearchingScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the title and the first step', () => {
    renderWithLanguage(<SearchingScreen />);
    expect(screen.getByText('Searching for your booking')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Checking your PIN…');
  });

  it('moves through the steps and stays on the last one', () => {
    renderWithLanguage(<SearchingScreen />);
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(screen.getByRole('status').textContent).toBe("Searching this station's lockers…");
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(screen.getByRole('status').textContent).toBe('Finding your booking…');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByRole('status').textContent).toBe('Finding your booking…');
  });

  it('can be read in Hindi', () => {
    renderWithLanguage(<SearchingScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'हिंदी' }));
    expect(screen.getByText('आपकी बुकिंग खोजी जा रही है')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('आपका पिन जांचा जा रहा है…');
  });

  it('stops its timer when it is removed', () => {
    const { unmount } = renderWithLanguage(<SearchingScreen />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
