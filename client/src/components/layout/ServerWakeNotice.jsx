// Small notice under the navbar while the API wakes up (see the wake timer in api/http.js).
// One notice for any number of slow requests; it disappears when the last one ends.
import { useSyncExternalStore } from 'react';
import { isServerWaking, subscribeServerWaking } from '../../api/http.js';

export default function ServerWakeNotice() {
  const waking = useSyncExternalStore(subscribeServerWaking, isServerWaking);

  // The live region stays on the page so screen readers announce the text when it appears
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[4.75rem] z-50 flex justify-center px-4"
    >
      {waking && (
        <p className="flex items-center gap-3 border border-brass/40 bg-cream/95 px-4 py-2 text-sm text-ink shadow-md backdrop-blur">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 animate-pulse rounded-full bg-brass"
          />
          Waking up the server — this can take up to a minute on first visit.
        </p>
      )}
    </div>
  );
}
