// Panel for the focused artwork. Wide screens: side panel with details, the curator's wall text, reactions, Met
// link, previous/next and close. Phones: compact bottom sheet that shows the rest under "More about this work".
// In both, only the artwork's details scroll: the reactions stay pinned just above previous/next/close.
import { useId } from 'react';
import { useAccessibility } from '../../context/AccessibilityContext.jsx';
import ArtworkPaletteNotes from '../ui/ArtworkPaletteNotes.jsx';
import ReactionButtons from './ReactionButtons.jsx';
import { getArtistLine, getMetUrl } from './utils/artworkInfo.js';

function MostReactedBadge({ className, children }) {
  return (
    <p
      className={`inline-flex items-center gap-1.5 border border-brass/60 bg-brass/10 px-2 text-[11px] tracking-wide text-ink ${className}`}
    >
      <span aria-hidden="true" className="text-brass">
        ✦
      </span>
      {children}
    </p>
  );
}

function DetailList({ details, className }) {
  return (
    <dl className={`space-y-2 text-sm ${className}`}>
      {details.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[88px_1fr] gap-2">
          <dt className="text-ink-soft">{label}</dt>
          <dd className="text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function WallText({ text }) {
  return (
    <>
      <div className="my-5 h-px w-12 bg-brass" />
      <p className="font-serif text-[15px] leading-relaxed whitespace-pre-line text-ink italic">
        {text}
      </p>
    </>
  );
}

function MetSource({ url }) {
  return (
    <div className="mt-5 text-xs text-ink-soft">
      <p>Source: The Metropolitan Museum of Art, CC0</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-block border-b border-ink text-sm text-ink hover:border-brass hover:text-brass"
      >
        View on The Met ↗
      </a>
    </div>
  );
}

function NavButtons({ onPrevious, onNext, onClose, className }) {
  return (
    <div className={`flex items-center gap-2 border-t border-cream-dark ${className}`}>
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
  );
}

// item: one entry of exhibition.items ({ slot, wallText, artwork, reactions, myReaction }).
// mostReacted: this artwork has the most reactions in the exhibition; the reaction props (and reducedMotion)
// go to ReactionButtons.
// sheet: phone layout (bottom sheet). expanded: the sheet shows everything; onToggleDetails switches it.
// sheetRef: lets GalleryScene measure the sheet so the camera can frame the artwork above it.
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
  sheet,
  expanded,
  sheetRef,
  onToggleDetails,
  onReact,
  onPrevious,
  onNext,
  onClose,
}) {
  const detailsId = useId();
  const { settings } = useAccessibility();
  if (!item) return null;
  const { artwork, wallText } = item;
  const metUrl = getMetUrl(artwork);
  const artistLine = getArtistLine(artwork);
  const showColorNotes = settings.colorDescriptions && Boolean(artwork.imageUrl);
  const details = [
    ['Artist', artistLine],
    ['Date', artwork.date],
    ['Department', artwork.department],
  ].filter(([, value]) => value);

  const eyebrow = (
    <p className="text-[11px] tracking-[0.3em] text-ink-soft uppercase">
      Artwork {index + 1} / {total}
      {touring && ' · Guided tour'}
    </p>
  );
  const reactionButtons = (
    <ReactionButtons
      key={artwork.itemKey ?? item.slot}
      reactions={item.reactions}
      myReaction={item.myReaction}
      pending={reactionPending}
      failed={reactionFailed}
      liveIncrease={liveIncrease}
      reducedMotion={reducedMotion}
      compact={sheet}
      onReact={onReact}
    />
  );
  const title = artwork.title || 'Untitled';

  if (!sheet) {
    return (
      <aside className="absolute inset-x-0 bottom-0 z-30 flex max-h-[50vh] flex-col border-t border-cream-dark bg-cream/97 shadow-2xl backdrop-blur sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[380px] sm:border">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-5">
          {eyebrow}
          {mostReacted && (
            <MostReactedBadge className="mt-3 py-1">
              Most reacted in this exhibition
            </MostReactedBadge>
          )}
          <h2 className="mt-3 font-serif text-2xl leading-snug text-ink">{title}</h2>
          <DetailList details={details} className="mt-5" />
          {showColorNotes && (
            <ArtworkPaletteNotes
              imageUrl={artwork.imageUrl}
              title={title}
              compact
              className="mt-4"
            />
          )}
          {wallText && <WallText text={wallText} />}
          {metUrl && <MetSource url={metUrl} />}
        </div>
        <div className="shrink-0 border-t border-cream-dark px-6 pt-4 pb-4">{reactionButtons}</div>
        <NavButtons
          onPrevious={onPrevious}
          onNext={onNext}
          onClose={onClose}
          className="px-6 py-4"
        />
      </aside>
    );
  }

  // Phones: the artist is always shown under the title, so the expanded list only adds date and department.
  const moreDetails = details.filter(([label]) => label !== 'Artist');
  const hasMore =
    moreDetails.length > 0 || Boolean(wallText) || Boolean(metUrl) || showColorNotes;

  return (
    <aside
      ref={sheetRef}
      className={`absolute inset-x-0 bottom-0 z-30 flex flex-col border-t border-cream-dark bg-cream/97 shadow-2xl backdrop-blur ${
        expanded ? 'max-h-[calc(100%-4rem)]' : 'max-h-[70%]'
      }`}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {eyebrow}
          {mostReacted && <MostReactedBadge className="py-0.5">Most reacted</MostReactedBadge>}
        </div>
        <h2 className="mt-2 font-serif text-xl leading-snug text-ink">{title}</h2>
        <p className="mt-0.5 text-sm text-ink-soft">{artistLine}</p>

        <div id={detailsId} hidden={!expanded}>
          {moreDetails.length > 0 && <DetailList details={moreDetails} className="mt-4" />}
          {showColorNotes && (
            <ArtworkPaletteNotes
              imageUrl={artwork.imageUrl}
              title={title}
              compact
              className="mt-4"
            />
          )}
          {wallText && <WallText text={wallText} />}
          {metUrl && <MetSource url={metUrl} />}
        </div>
        {hasMore && (
          <button
            type="button"
            onClick={onToggleDetails}
            aria-expanded={expanded}
            aria-controls={detailsId}
            className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-xs tracking-wide text-ink underline decoration-ink/40 underline-offset-4 hover:text-brass hover:decoration-brass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {expanded ? 'Show less' : 'More about this work'}
            <span aria-hidden="true">{expanded ? '↑' : '↓'}</span>
          </button>
        )}
      </div>
      {/* Same spacing as when the row sat at the end of the text, so the compact sheet keeps its height. */}
      <div
        className={`shrink-0 px-5 pb-3 ${expanded ? 'border-t border-cream-dark pt-3' : 'pt-2'}`}
      >
        {reactionButtons}
      </div>
      <NavButtons
        onPrevious={onPrevious}
        onNext={onNext}
        onClose={onClose}
        className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      />
    </aside>
  );
}
