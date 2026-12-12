// Grid of artwork cards. It also shows the loading, error and empty states.
// selectedIds: metObjectIds to mark as selected (for D's ArtworkPicker).
import ArtworkCard from './ArtworkCard.jsx';

export default function ArtworkGrid({
  artworks = [],
  loading = false,
  error = '',
  onRetry,
  onSelect,
  selectedIds = [],
  emptyText = 'No artworks found. Try another search.',
  columns = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
}) {
  const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds);

  if (error) {
    return (
      <div role="alert" className="rounded-lg bg-red-50 p-4 text-center text-red-700">
        <p>{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-2 font-medium underline">
            Try again
          </button>
        )}
      </div>
    );
  }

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

  if (artworks.length === 0) {
    return <p className="p-8 text-center text-neutral-500">{emptyText}</p>;
  }

  return (
    <div className={`grid gap-4 ${columns}`}>
      {artworks.map((artwork) => (
        <ArtworkCard
          key={artwork.metObjectId}
          artwork={artwork}
          onSelect={onSelect}
          selected={selected.has(artwork.metObjectId)}
        />
      ))}
    </div>
  );
}
