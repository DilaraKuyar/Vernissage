// Left side of the editor: search the Met collection (B's SearchBar and ArtworkGrid, with the "incomplete" note)
// and pick artworks. Cards can be dragged onto a place of the room plan, or tapped and then a place tapped
// (the way to do it on phones). An artwork already in the room is marked with its place: picking it moves it.
// The page runs the search (useCollectionSearch) and passes the results in.
import { useDraggable } from '@dnd-kit/core';
import { apiAssetUrl } from '../../api/collection.js';
import { artworkKey, placeLabel } from '../../utils/editorState.js';
import ArtworkGrid from '../collection/ArtworkGrid.jsx';
import SearchBar from '../collection/SearchBar.jsx';
import Button from '../ui/Button.jsx';

// placedSlot: the place it hangs on (null if not in the room); armed: it waits for a tap on a place.
function PickerCard({ artwork, placedSlot, armed, onPick }) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `pick:${artworkKey(artwork)}`,
    data: { artwork },
  });
  const inRoom = placedSlot !== null;

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={() => onPick(artwork)}
      aria-pressed={armed}
      className={`group block w-full touch-manipulation overflow-hidden rounded-xl border bg-cream text-left shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass ${
        armed ? 'border-brass ring-2 ring-brass' : 'border-ink/15 hover:border-ink/40'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <span className="relative block aspect-square overflow-hidden bg-cream-dark">
        <img
          src={apiAssetUrl(artwork.imageUrl)}
          alt=""
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover"
        />
        {inRoom && (
          <span className="absolute top-1.5 left-1.5 rounded-full bg-ink px-2 py-0.5 text-[11px] text-cream">
            In room · {placeLabel(placedSlot)}
          </span>
        )}
      </span>
      <span className="block p-2.5">
        <span className="line-clamp-2 text-sm font-medium text-ink">
          {artwork.title || 'Untitled'}
        </span>
        <span className="mt-0.5 line-clamp-1 text-xs text-ink-soft">
          {artwork.artist || 'Unknown artist'}
        </span>
      </span>
    </button>
  );
}

// Shown under the pointer while an artwork is dragged (in the page's DragOverlay).
export function DragPreview({ artwork }) {
  return (
    <div className="w-24 cursor-grabbing overflow-hidden rounded-lg border-2 border-brass bg-cream shadow-2xl">
      <img
        src={apiAssetUrl(artwork.imageUrl)}
        alt=""
        className="aspect-square w-full object-cover"
      />
      <p className="line-clamp-2 p-1.5 text-[11px] leading-tight text-ink">
        {artwork.title || 'Untitled'}
      </p>
    </div>
  );
}

// search: what useCollectionSearch returns, plus query and onSearch. slotOfKey(itemKey): place or null.
// armedKey: itemKey of the artwork waiting for a tap on a place.
export default function ArtworkPicker({ search, slotOfKey, armedKey, onPick }) {
  const { query, onSearch, items, total, incomplete, loading, loadingMore, error, hasMore } =
    search;

  return (
    <div>
      <SearchBar
        value={query}
        onSearch={onSearch}
        placeholder="Search the Met collection…"
        allowEmpty
      />
      <p className="mt-3 mb-3 text-sm text-ink-soft" aria-live="polite">
        {!query
          ? 'Highlights from the collection'
          : !loading && !error && `About ${total.toLocaleString()} results for “${query}”`}
      </p>
      <div className="lg:max-h-[calc(100dvh-16rem)] lg:overflow-y-auto lg:pr-1">
        <ArtworkGrid
          artworks={items}
          loading={loading}
          error={error}
          onRetry={search.retry}
          incomplete={incomplete}
          columns="grid-cols-2 sm:grid-cols-3"
          renderCard={(artwork) => {
            const key = artworkKey(artwork);
            return (
              <PickerCard
                artwork={artwork}
                placedSlot={slotOfKey(key)}
                armed={armedKey === key}
                onPick={onPick}
              />
            );
          }}
        />
        {hasMore && !loading && !error && (
          <div className="mt-6 text-center">
            <Button variant="secondary" onClick={search.loadMore} loading={loadingMore}>
              Load more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
