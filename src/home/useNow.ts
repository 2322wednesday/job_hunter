// The current time, read again whenever the app comes back to the front (iOS keeps it alive for days).
import { useEffect, useState } from 'react';

export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  return now;
}

/** A newly opened screen starts at the top (the hash router keeps the old position). */
export function useScrollTop(): void {
  useEffect(() => {
    // braces on purpose: newer browsers return a promise from scrollTo, and an effect must not
    window.scrollTo(0, 0);
  }, []);
}
