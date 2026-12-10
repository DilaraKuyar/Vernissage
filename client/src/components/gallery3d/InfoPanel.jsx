// Panel for the focused artwork (side panel on wide screens, bottom sheet on phones): details, the curator's
// wall text, reaction buttons, Met source link, previous/next and close.
import ReactionButtons from './ReactionButtons.jsx';
import { getArtistLine, getMetUrl } from './utils/artworkInfo.js';

// item: one entry of exhibition.items ({ slot, wallText, artwork, reactions, myReaction }).
// mostReacted: this artwork has the most reactions in the exhibition; the reaction props (and reducedMotion)
// go to ReactionButtons.
export default function InfoPanel({
  item,
  index,
  total,
  touring,
  mostReacted,
  reactionPending,
  reactionFailed,
  liveIncrease,
  reducedMotion,
  onReact,
  onPrevious,
  onNext,
  onClose,
}) {
  if (!item) return null;
  const { artwork, wallText } = item;
  const metUrl = getMetUrl(artwork);
  const details = [
    ['Artist', getArtistLine(artwork)],
    ['Date', artwork.date],
    ['Department', artwork.department],
  ].filter(([, value]) => value);

  return (
    <aside className="absolute inset-x-0 bottom-0 z-30 flex max-h-[50vh] flex-col border-t border-cream-dark bg-cream/97 shadow-2xl backdrop-blur sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[380px] sm:border">
      <div className="flex-1 overflow-y-auto px-6 pt-6 pb-4">
        <p className="text-[11px] tracking-[0.3em] text-ink-soft uppercase">
          Artwork {index + 1} / {total}
          {touring && ' · Guided tour'}
        </p>
        {mostReacted && (
          <p className="mt-3 inline-flex items-center gap-1.5 border border-brass/60 bg-brass/10 px-2 py-1 text-[11px] tracking-wide text-ink">
            <span aria-hidden="true" className="text-brass">
              ✦
            </span>
            Most reacted in this exhibition
          </p>
        )}
        <h2 className="mt-3 font-serif text-2xl leading-snug text-ink">
          {artwork.title || 'Untitled'}
        </h2>

        <dl className="mt-5 space-y-2 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[88px_1fr] gap-2">
              <dt className="text-ink-soft">{label}</dt>
              <dd className="text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        {wallText && (
          <>
            <div className="my-5 h-px w-12 bg-brass" />
            <p className="font-serif text-[15px] leading-relaxed whitespace-pre-line text-ink italic">
              {wallText}
            </p>
          </>
        )}

        <ReactionButtons
          key={artwork.itemKey ?? item.slot}
          reactions={item.reactions}
          myReaction={item.myReaction}
          pending={reactionPending}
          failed={reactionFailed}
          liveIncrease={liveIncrease}
          reducedMotion={reducedMotion}
          onReact={onReact}
        />

        {metUrl && (
          <div className="mt-5 text-xs text-ink-soft">
            <p>Source: The Metropolitan Museum of Art, CC0</p>
            <a
              href={metUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block border-b border-ink text-sm text-ink hover:border-brass hover:text-brass"
            >
              View on The Met ↗
            </a>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-cream-dark px-6 py-4">
        <button
          type="button"
          onClick={onPrevious}
          className="border border-cream-dark px-3 py-2 text-xs text-ink hover:bg-cream-dark"
        >
          ← Previous
        </button>
        <button
          type="button"
          onClick={onNext}
          className="border border-cream-dark px-3 py-2 text-xs text-ink hover:bg-cream-dark"
        >
          Next →
        </button>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto bg-ink px-4 py-2 text-xs text-cream hover:bg-ink/85"
        >
          Close
        </button>
      </div>
    </aside>
  );
}
