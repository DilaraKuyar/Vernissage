// Heart button with the like count. The page decides what a click does (like, or send a guest to log in).
// disabledReason: when set (e.g. for drafts) the button is off and the reason is its tooltip.
import { formatNumber } from '../../utils/format.js';

function HeartIcon({ filled }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`size-4 ${filled ? 'fill-current' : 'fill-none'}`}
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M12 20.5s-7.5-4.6-9.4-9.2C1.2 7.9 3.4 4.5 6.9 4.5c2 0 3.6 1.1 5.1 3 1.5-1.9 3.1-3 5.1-3 3.5 0 5.7 3.4 4.3 6.8-1.9 4.6-9.4 9.2-9.4 9.2Z" />
    </svg>
  );
}

export default function LikeButton({ liked, count, onClick, pending = false, disabledReason }) {
  const disabled = Boolean(disabledReason);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || pending}
      aria-pressed={disabled ? undefined : liked}
      title={disabledReason || undefined}
      className={
        'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ' +
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass ' +
        'disabled:cursor-not-allowed disabled:opacity-60 ' +
        (liked
          ? 'border-brass bg-brass/10 text-brass hover:bg-brass/20'
          : 'border-ink/25 text-ink hover:border-ink/50 hover:bg-cream-dark')
      }
    >
      <HeartIcon filled={liked} />
      <span>{liked ? 'Liked' : 'Like'}</span>
      <span aria-hidden="true" className="text-ink-soft">
        ·
      </span>
      <span className="text-ink-soft">
        {formatNumber(count)}
        <span className="sr-only">{Number(count) === 1 ? ' like' : ' likes'}</span>
      </span>
    </button>
  );
}
