// Calls onRefresh every REACTION_REFRESH_MS while enabled (info panel open) and the browser tab is visible.
import { useEffect, useRef } from 'react';
import { REACTION_REFRESH_MS } from '../../../config/gallerySettings.js';

export function useReactionRefresh({ enabled, onRefresh }) {
  const latestOnRefresh = useRef(onRefresh);
  useEffect(() => {
    latestOnRefresh.current = onRefresh;
  }, [onRefresh]);

  const active = enabled && Boolean(onRefresh);

  useEffect(() => {
    if (!active) return undefined;
    let inFlight = false; // a slow refetch is not stacked with the next one
    const timer = setInterval(() => {
      if (inFlight || document.visibilityState !== 'visible') return;
      inFlight = true;
      Promise.resolve()
        .then(() => latestOnRefresh.current?.())
        .catch((error) => console.warn('Reaction refresh failed:', error))
        .finally(() => {
          inFlight = false;
        });
    }, REACTION_REFRESH_MS);
    return () => clearInterval(timer);
  }, [active]);
}
