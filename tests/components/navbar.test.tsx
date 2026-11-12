import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Navbar } from '../../src/components/Navbar';
import { renderWithLanguage } from '../helpers/render-with-language';

describe('Navbar', () => {
  it('shows the MLock logo', () => {
    renderWithLanguage(<Navbar />);
    expect(screen.getByRole('img', { name: 'MLock' })).toBeTruthy();
  });

  it('has no back button unless one is asked for', () => {
    renderWithLanguage(<Navbar />);
    expect(screen.queryByRole('button', { name: 'Go back' })).toBeNull();
  });

  it('shows a back button that calls onBack', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    renderWithLanguage(<Navbar onBack={onBack} />);
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('switches to Hindi, relabels the back button and sets the page language', async () => {
    const user = userEvent.setup();
    renderWithLanguage(<Navbar onBack={() => undefined} />);
    expect(screen.getByRole('button', { name: 'ENG' }).getAttribute('aria-pressed')).toBe('true');

    await user.click(screen.getByRole('button', { name: 'हिंदी' }));

    expect(screen.getByRole('button', { name: 'हिंदी' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'वापस जाएं' })).toBeTruthy();
    expect(document.documentElement.lang).toBe('hi');
  });
});
