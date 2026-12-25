import { useEffect, useState } from 'react';

/** Current time, refreshed every `intervalMs` (default 30 s). */
export const useNow = (intervalMs = 30000): Date => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
};
