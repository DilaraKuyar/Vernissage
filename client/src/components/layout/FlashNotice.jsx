// A one-time notice carried by a redirect: navigate(to, { state: { flash: 'Only admins can open that page.' } }).
// It shows at the top of the page it lands on and goes away after a few seconds or with the close button.
// Going away replaces the history entry without the flash, so a reload or "back" does not show it again.
import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';

const SHOW_FOR_MS = 8000;

export default function FlashNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const message = location.state?.flash;

  const dismiss = useCallback(() => {
    const { flash: _flash, ...rest } = location.state ?? {};
    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: Object.keys(rest).length ? rest : null,
      preventScrollReset: true,
    });
  }, [location, navigate]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(dismiss, SHOW_FOR_MS);
    return () => clearTimeout(timer);
  }, [message, dismiss]);

  // The live region stays on the page so screen readers announce the text when it appears
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-6xl px-4">
      {message && (
        <p className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-brass/40 bg-brass/10 px-4 py-3 text-sm text-ink">
          <span>{message}</span>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss"
            className="shrink-0 rounded-full p-1 text-ink-soft hover:bg-ink/5 hover:text-ink"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4">
              <path
                d="M5 5l10 10M15 5L5 15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </p>
      )}
    </div>
  );
}
