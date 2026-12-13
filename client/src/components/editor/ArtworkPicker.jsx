// Left side of the editor, in two tabs: "Collection" searches the Met (B's SearchBar and ArtworkGrid, with the
// "incomplete" note) and "My photos" lists the user's PhotoStudio artworks, each with an edit button (opens
// PhotoStudio with the saved photo; older photos without one can only get a new title) and a delete button
// that asks first. "Upload your own photo" opens PhotoStudio (the page owns it). Cards can be dragged onto a place of the
// room plan, or tapped and then a place tapped (the way to do it on phones). An artwork already in the room is
// marked with its place: picking it moves it. The page loads the data and passes it in.
import { useId, useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { apiAssetUrl } from '../../api/collection.js';
import { getApiError } from '../../api/http.js';
import { artworkKey, placeLabel } from '../../utils/editorState.js';
import ArtworkGrid from '../collection/ArtworkGrid.jsx';
import SearchBar from '../collection/SearchBar.jsx';
import Button from '../ui/Button.jsx';
import DeletePhotoDialog from './DeletePhotoDialog.jsx';
import RenamePhotoDialog from './RenamePhotoDialog.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Spinner from '../ui/Spinner.jsx';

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

function CollectionTab({ search, renderCard }) {
  const { query, onSearch, items, total, incomplete, loading, loadingMore, error, hasMore } =
    search;
  return (
    <>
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
      <div className="lg:max-h-[calc(100dvh-20rem)] lg:overflow-y-auto lg:pr-1">
        <ArtworkGrid
          artworks={items}
          loading={loading}
          error={error}
          onRetry={search.retry}
          incomplete={incomplete}
          columns="grid-cols-2 sm:grid-cols-3"
          renderCard={renderCard}
        />
        {hasMore && !loading && !error && (
          <div className="mt-6 text-center">
            <Button variant="secondary" onClick={search.loadMore} loading={loadingMore}>
              Load more
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

const iconButton =
  'rounded-full bg-cream/90 p-1.5 shadow-sm hover:bg-cream focus-visible:outline-2 focus-visible:outline-brass';

function PhotosTab({ photos, renderCard, onAskDelete, onEdit, onUpload }) {
  const { items, max, loading, error, onRetry } = photos;
  if (loading && items.length === 0) return <Spinner label="Loading your photos…" />;
  if (error) return <ErrorMessage message={error} onRetry={onRetry} />;
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-ink/20 px-4 py-10 text-center">
        <p className="font-serif text-xl text-ink">No photos yet</p>
        <p className="mt-1 text-sm text-ink-soft">
          Turn a photo of yours into a painting and hang it in your room.
        </p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={onUpload}>
          Upload your own photo
        </Button>
      </div>
    );
  }
  return (
    <>
      <p className="mb-3 text-sm text-ink-soft">
        {items.length} of {max} photos
      </p>
      <div className="lg:max-h-[calc(100dvh-20rem)] lg:overflow-y-auto lg:pr-1">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {items.map((artwork) => (
            <li key={artwork.userArtworkId} className="relative">
              {renderCard(artwork)}
              <div className="absolute top-1.5 right-1.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onEdit(artwork)}
                  aria-label={`${artwork.hasOriginal ? 'Edit' : 'Edit title of'} “${artwork.title || 'Untitled'}”`}
                  title={artwork.hasOriginal ? 'Edit' : 'Edit title'}
                  className={`${iconButton} text-ink`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => onAskDelete(artwork)}
                  aria-label={`Delete “${artwork.title || 'Untitled'}”`}
                  title="Delete"
                  className={`${iconButton} text-red-700`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                  </svg>
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

const TABS = [
  { id: 'collection', label: 'Collection' },
  { id: 'photos', label: 'My photos' },
];

// search: what useCollectionSearch returns, plus query and onSearch.
// photos: { items (editor artworks), max, loading, error, onRetry } for the user's PhotoStudio artworks.
// tab / onTabChange: 'collection' | 'photos'. slotOfKey(itemKey): place or null.
// armedKey: itemKey of the artwork waiting for a tap on a place. onPick(artwork): a card was tapped.
// onUpload(): open PhotoStudio. loadPhotoUsage(artwork): Promise of GET /user-artworks/:id/usage, shown in the
// delete dialog. onDeletePhoto(artwork): Promise, deletes a user artwork. onEditPhoto(artwork): open PhotoStudio
// to edit it. onRenamePhoto(artwork, title): Promise, for photos saved without an original.
export default function ArtworkPicker({
  search,
  photos,
  tab,
  onTabChange,
  slotOfKey,
  armedKey,
  onPick,
  onUpload,
  loadPhotoUsage,
  onDeletePhoto,
  onEditPhoto,
  onRenamePhoto,
}) {
  const baseId = useId();
  const [toDelete, setToDelete] = useState(null);
  const [toRename, setToRename] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [usage, setUsage] = useState({ loading: false, error: '', data: null });
  const usageRequest = useRef(0); // only the answer for the photo still on screen counts

  async function checkUsage(artwork) {
    const request = ++usageRequest.current;
    setUsage({ loading: true, error: '', data: null });
    try {
      const data = await loadPhotoUsage(artwork);
      if (request === usageRequest.current) setUsage({ loading: false, error: '', data });
    } catch (err) {
      if (request === usageRequest.current) {
        setUsage({ loading: false, error: getApiError(err).message, data: null });
      }
    }
  }

  function askDelete(artwork) {
    setToDelete(artwork);
    setDeleteError('');
    checkUsage(artwork);
  }
  const full = !photos.loading && !photos.error && photos.items.length >= photos.max;

  const renderCard = (artwork) => {
    const key = artworkKey(artwork);
    return (
      <PickerCard
        artwork={artwork}
        placedSlot={slotOfKey(key)}
        armed={armedKey === key}
        onPick={onPick}
      />
    );
  };

  function closeDialog() {
    if (deleting) return;
    usageRequest.current += 1;
    setToDelete(null);
    setDeleteError('');
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await onDeletePhoto(toDelete);
      setToDelete(null);
    } catch (err) {
      setDeleteError(getApiError(err).message);
    } finally {
      setDeleting(false);
    }
  }

  // Left and right arrows move between the tabs
  function handleTabKey(event) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(index + step + TABS.length) % TABS.length];
    onTabChange(next.id);
    document.getElementById(`${baseId}-${next.id}-tab`)?.focus();
  }

  return (
    <div>
      <div className="mb-4">
        <Button
          variant="secondary"
          onClick={onUpload}
          disabled={full}
          aria-describedby={full ? `${baseId}-limit` : undefined}
          className="w-full sm:w-auto"
        >
          Upload your own photo
        </Button>
        {full && (
          <p id={`${baseId}-limit`} className="mt-2 text-sm text-ink-soft">
            You have {photos.max} of {photos.max} photos, the most you can keep. Delete one in My
            photos to upload a new one.
          </p>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Where to pick artworks from"
        className="mb-4 flex gap-1 border-b border-ink/15"
      >
        {TABS.map(({ id, label }) => {
          const selected = tab === id;
          return (
            <button
              key={id}
              id={`${baseId}-${id}-tab`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onTabChange(id)}
              onKeyDown={handleTabKey}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brass ${
                selected ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {label}
              {id === 'photos' && !photos.loading && !photos.error && (
                <span className="ml-1.5 text-xs text-ink-soft">{photos.items.length}</span>
              )}
            </button>
          );
        })}
      </div>

      <div id={`${baseId}-${tab}-panel`} role="tabpanel" aria-labelledby={`${baseId}-${tab}-tab`}>
        {tab === 'photos' ? (
          <PhotosTab
            photos={photos}
            renderCard={renderCard}
            onAskDelete={askDelete}
            onEdit={(artwork) =>
              artwork.hasOriginal ? onEditPhoto(artwork) : setToRename(artwork)
            }
            onUpload={onUpload}
          />
        ) : (
          <CollectionTab search={search} renderCard={renderCard} />
        )}
      </div>

      <DeletePhotoDialog
        artwork={toDelete}
        usage={usage}
        onRetryUsage={() => checkUsage(toDelete)}
        deleting={deleting}
        error={deleteError}
        onCancel={closeDialog}
        onConfirm={confirmDelete}
      />
      <RenamePhotoDialog
        artwork={toRename}
        onSave={onRenamePhoto}
        onClose={() => setToRename(null)}
      />
    </div>
  );
}
