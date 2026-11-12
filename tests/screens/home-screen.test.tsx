import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HomeScreen } from '../../src/screens/HomeScreen';
import { renderWithLanguage } from '../helpers/render-with-language';

function setup() {
  const onRetrieve = vi.fn();
  const onHelp = vi.fn();
  renderWithLanguage(<HomeScreen onRetrieve={onRetrieve} onHelp={onHelp} />);
  return { onRetrieve, onHelp, user: userEvent.setup() };
}

describe('HomeScreen', () => {
  it('shows the English texts by default', () => {
    setup();
    expect(screen.getByText("India's Smart Locker Station")).toBeTruthy();
    expect(screen.getByText(/Store Your Bags\./)).toBeTruthy();
    expect(screen.getByText(/Explore Freely\./)).toBeTruthy();
    expect(screen.getByText('Please Collect Your Stored Items')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Need Help?' })).toBeTruthy();
  });

  it('calls onRetrieve when the retrieve button is pressed', async () => {
    const { onRetrieve, user } = setup();
    await user.click(screen.getByRole('button', { name: 'TOUCH HERE TO RETRIEVE YOUR BELONGINGS' }));
    expect(onRetrieve).toHaveBeenCalledTimes(1);
  });

  it('calls onHelp when the help button is pressed', async () => {
    const { onHelp, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Need Help?' }));
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it('switches to Hindi', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'हिंदी' }));
    expect(screen.getByText('भारत का स्मार्ट लॉकर स्टेशन')).toBeTruthy();
    expect(screen.getByText('कृपया अपना जमा सामान लें')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'मदद चाहिए?' })).toBeTruthy();
  });

  it('no longer says "luggage" anywhere', () => {
    setup();
    expect(screen.queryByText(/luggage/i)).toBeNull();
  });
});
