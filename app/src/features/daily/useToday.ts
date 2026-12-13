import { useEffect, useState } from 'react';
import { dailyKey } from './daily';

/**
 * Today's day key, kept current: it changes at the player's midnight, and when the page comes back
 * into view (a phone that slept past midnight), so a menu left open shows the new day's game.
 */
export function useToday(): string {
  const [today, setToday] = useState(dailyKey);
  useEffect(() => {
    const refresh = () => setToday(dailyKey());
    const now = new Date();
    // A moment after the next local midnight.
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1).getTime();
    const timer = setTimeout(refresh, midnight - now.getTime());
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [today]);
  return today;
}
