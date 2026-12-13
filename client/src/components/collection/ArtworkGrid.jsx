// Grid of artwork cards. It also shows the loading, error and empty states.
// selectedIds: metObjectIds to mark as selected (for D's ArtworkPicker).
// incomplete: shows a note that some artworks couldn't be loaded (from useCollectionSearch).
// renderCard (optional): (artwork) => element, draws each card instead of ArtworkCard (the editor's
// draggable cards); the loading, error, empty and incomplete states stay the same.
import ErrorMessage from '../ui/ErrorMessage.jsx';
import ArtworkCard from './ArtworkCard.jsx';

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
  renderCard,
}) {
  const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds);

  if (error) return <ErrorMessage message={error} onRetry={onRetry} />;

  // Skeleton cards while the first page is loading
  if (loading) {
    return (
      <div className={`grid gap-4 ${columns}`} aria-busy="true">
        {Array.from({ length: 8 }, (_, i) => (
          <div
            key={i}
            className="animate-pulse overflow-hidden rounded-xl border border-neutral-200 bg-white"
          >
            <div className="aspect-square bg-neutral-200" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-3/4 rounded bg-neutral-200" />
              <div className="h-3 w-1/2 rounded bg-neutral-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const note = incomplete && (
    <p role="status" className="mb-3 rounded-lg bg-brass/10 px-3 py-2 text-sm text-ink-soft">
      Some artworks couldn&apos;t be loaded right now. Try again in a minute.
    </p>
  );

  if (artworks.length === 0) {
    return (
      <>
        {note}
        <p className="p-8 text-center text-neutral-500">{emptyText}</p>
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
