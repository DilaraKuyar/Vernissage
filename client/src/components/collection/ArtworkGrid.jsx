// Grid or Masonry gallery wall of artwork cards, with loading, error, and empty states.
// layout="masonry" uses a multi-column Pinterest-style gallery wall that preserves natural aspect ratios.
// selectedIds: metObjectIds to mark as selected (for ArtworkPicker).
// incomplete: shows a note that some artworks couldn't be loaded (from useCollectionSearch).
// renderCard (optional): (artwork) => element, draws each card instead of ArtworkCard (the editor's
// draggable cards); the loading, error, empty and incomplete states stay the same.
import ErrorMessage from '../ui/ErrorMessage.jsx';
import ArtworkCard from './ArtworkCard.jsx';

const MASONRY_SKELETON_ASPECTS = [
  'aspect-3/4',
  'aspect-4/3',
  'aspect-square',
  'aspect-4/5',
  'aspect-5/4',
  'aspect-2/3',
  'aspect-4/3',
  'aspect-3/4',
];

export default function ArtworkGrid({
  artworks = [],
  loading = false,
  error = '',
  onRetry,
  incomplete = false,
  onSelect,
  selectedIds = [],
  emptyText = 'No artworks found. Try another search.',
  columns = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
  layout = 'grid',
  renderCard,
}) {
  const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds);
  const isMasonry = layout === 'masonry' && !renderCard;

  if (error) return <ErrorMessage message={error} onRetry={onRetry} />;

  // Skeleton cards while the first page is loading
  if (loading) {
    if (isMasonry) {
      return (
        <div
          className="columns-1 gap-6 sm:columns-2 lg:columns-3 xl:columns-4"
          aria-busy="true"
        >
          {MASONRY_SKELETON_ASPECTS.map((aspect, i) => (
            <div
              key={i}
              className="mb-6 break-inside-avoid animate-pulse overflow-hidden rounded-2xl border border-ink/10 bg-cream"
            >
              <div className="bg-cream-dark/60 p-3">
                <div className={`${aspect} w-full bg-cream-dark`} />
              </div>
              <div className="space-y-2 border-t border-ink/10 px-4 py-3">
                <div className="h-4 w-3/4 rounded bg-cream-dark" />
                <div className="h-3 w-1/2 rounded bg-cream-dark/80" />
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className={`grid gap-4 ${columns}`} aria-busy="true">
        {Array.from({ length: 8 }, (_, i) => (
          <div
            key={i}
            className="animate-pulse overflow-hidden rounded-xl border border-ink/10 bg-cream"
          >
            <div className="aspect-square bg-cream-dark" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-3/4 rounded bg-cream-dark" />
              <div className="h-3 w-1/2 rounded bg-cream-dark/80" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const note = incomplete && (
    <p
      role="status"
      className="mb-4 rounded-xl border border-brass/30 bg-brass/10 px-4 py-2.5 text-sm text-ink-soft"
    >
      Some artworks couldn&apos;t be loaded right now. Try again in a minute.
    </p>
  );

  if (artworks.length === 0) {
    return (
      <>
        {note}
        <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-14 text-center">
          <p className="font-serif text-xl text-ink-soft">{emptyText}</p>
        </div>
      </>
    );
  }

  if (isMasonry) {
    return (
      <>
        {note}
        <div className="columns-1 gap-6 sm:columns-2 lg:columns-3 xl:columns-4">
          {artworks.map((artwork) => (
            <div key={artwork.metObjectId} className="mb-6 break-inside-avoid">
              <ArtworkCard
                artwork={artwork}
                onSelect={onSelect}
                selected={selected.has(artwork.metObjectId)}
                variant="masonry"
              />
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      {note}
      <div className={`grid gap-4 ${columns}`}>
        {artworks.map((artwork) =>
          renderCard ? (
            <div key={artwork.metObjectId}>{renderCard(artwork)}</div>
          ) : (
            <ArtworkCard
              key={artwork.metObjectId}
              artwork={artwork}
              onSelect={onSelect}
              selected={selected.has(artwork.metObjectId)}
            />
          )
        )}
      </div>
    </>
  );
}
