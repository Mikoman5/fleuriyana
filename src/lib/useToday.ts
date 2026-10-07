import { useSyncExternalStore } from 'react';
import { toDateKey, type DateKey } from './dates';

/**
 * Today's date, kept current: re-checked every minute and whenever the app comes back
 * to the foreground, so a screen left open overnight rolls over to the new day.
 */
function subscribe(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 60_000);
  document.addEventListener('visibilitychange', onChange);
  window.addEventListener('focus', onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
    window.removeEventListener('focus', onChange);
  };
}

const getToday = () => toDateKey(new Date());

export function useToday(): DateKey {
  return useSyncExternalStore(subscribe, getToday, getToday);
}
