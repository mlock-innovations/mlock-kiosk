import { useState, useEffect } from 'react';
import { checkOnlineStatus } from '../api/client';

const ONLINE_CHECK_INTERVAL_MS = 30_000;

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      const result = await checkOnlineStatus();
      if (!cancelled) setOnline(result);
    }

    check();
    const interval = setInterval(check, ONLINE_CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return online;
}
