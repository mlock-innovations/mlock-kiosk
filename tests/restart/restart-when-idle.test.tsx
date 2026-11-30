import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RestartWhenIdle } from '../../src/restart/RestartWhenIdle';

// A restart that was asked for happens only while the idle screen is showing, so nobody is ever cut off mid-visit.

afterEach(() => {
  cleanup();
});

function GoIdle() {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => {
        navigate('/idle');
      }}
    >
      go idle
    </button>
  );
}

function page(path: string, pending: boolean, reload: () => void) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <RestartWhenIdle pending={pending} reload={reload} />
      <GoIdle />
    </MemoryRouter>
  );
}

describe('restarting the kiosk when it is idle', () => {
  it('does nothing while no restart is asked for, even on the idle screen', () => {
    const reload = vi.fn();

    render(page('/idle', false, reload));

    expect(reload).not.toHaveBeenCalled();
  });

  it('restarts at once when a restart is asked for and the idle screen is showing', () => {
    const reload = vi.fn();

    render(page('/idle', true, reload));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('waits while a customer is on any other screen', () => {
    for (const path of ['/', '/mobile', '/pin', '/searching', '/notice', '/booking', '/wallet', '/unlocked', '/help']) {
      const reload = vi.fn();

      render(page(path, true, reload));

      expect(reload, path).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('restarts as soon as the screen goes idle', () => {
    const reload = vi.fn();
    render(page('/booking', true, reload));
    expect(reload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('go idle'));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('restarts when the request arrives while the idle screen is already showing', () => {
    const reload = vi.fn();
    const { rerender } = render(page('/idle', false, reload));
    expect(reload).not.toHaveBeenCalled();

    rerender(page('/idle', true, reload));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('asks for one restart only', () => {
    const reload = vi.fn();
    const { rerender } = render(page('/idle', true, reload));

    rerender(page('/idle', true, reload));
    rerender(page('/idle', true, reload));

    expect(reload).toHaveBeenCalledTimes(1);
  });
});
