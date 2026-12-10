// The info panel's three reaction buttons with their counts; the visitor's own reaction is shown pressed.
import { REACTION_TYPES } from './utils/reactions.js';

const LABELS = { moving: 'Moving', surprising: 'Surprising', thoughtful: 'Thoughtful' };

// onReact(type) is undefined when the page cannot save reactions: counts still show, the buttons are inactive.
// pending: a click on this artwork is being saved (further clicks wait); failed: the last click was rolled back.
export default function ReactionButtons({ reactions, myReaction, pending, failed, onReact }) {
  const interactive = Boolean(onReact);

  return (
    <div className="mt-6">
      <p className="text-[11px] tracking-[0.3em] text-ink-soft uppercase">Reactions</p>
      <div
        className="mt-3 grid grid-cols-3 gap-2"
        role="group"
        aria-label="Reactions"
        aria-busy={pending}
      >
        {REACTION_TYPES.map((type) => {
          const pressed = myReaction === type;
          const hover = pressed ? 'hover:bg-ink/85' : 'hover:bg-cream-dark';
          return (
            <button
              key={type}
              type="button"
              aria-pressed={pressed}
              aria-label={`${LABELS[type]}, ${reactions[type]}`}
              disabled={!interactive}
              onClick={() => onReact(type)}
              className={`flex min-h-14 flex-col items-center justify-center border px-1 py-2 transition ${
                pressed ? 'border-ink bg-ink text-cream' : 'border-cream-dark text-ink'
              } ${interactive ? (pending ? 'cursor-wait' : hover) : 'cursor-default'}`}
            >
              <span className="font-serif text-lg leading-none tabular-nums">
                {reactions[type]}
              </span>
              <span className="mt-1.5 text-[11px] tracking-wide">{LABELS[type]}</span>
            </button>
          );
        })}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          Couldn't save your reaction
        </p>
      )}
    </div>
  );
}
