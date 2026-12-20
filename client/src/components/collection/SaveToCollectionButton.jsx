// One-click "Save to collection" picker button + modal: lets logged-in users save any artwork
// into an existing collection with 1 click, toggle it off, or create a new collection on the spot.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import {
  addArtworkToCollection,
  createCollection,
  getMyCollections,
  removeArtworkFromCollection,
} from '../../api/collections.js';
import { getApiError } from '../../api/http.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Modal from '../ui/Modal.jsx';
import Spinner from '../ui/Spinner.jsx';

function BookmarkIcon({ filled }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`size-4 ${filled ? 'fill-current' : 'fill-none'}`}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 4.5h12a1 1 0 0 1 1 1V20l-7-4-7 4V5.5a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

export default function SaveToCollectionButton({
  artwork,
  variant = 'button', // 'button' (ArtworkPage) | 'icon' (ArtworkCard overlay)
  className = '',
}) {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [collections, setCollections] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [newName, setNewName] = useState('');
  const [newVisibility, setNewVisibility] = useState('private');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open || !user) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getMyCollections({ signal: controller.signal })
      .then((items) => setCollections(items))
      .catch((err) => {
        if (!controller.signal.aborted) setError(getApiError(err).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, user]);

  const savedInCount = collections
    ? collections.filter((c) => c.items.some((i) => i.metObjectId === artwork.metObjectId)).length
    : 0;

  function openPicker(event) {
    event.preventDefault();
    event.stopPropagation();
    setOpen(true);
  }

  async function toggleCollection(col) {
    if (busyId) return;
    const alreadySaved = col.items.some((i) => i.metObjectId === artwork.metObjectId);
    setBusyId(col._id);
    setError('');
    try {
      const updated = alreadySaved
        ? await removeArtworkFromCollection(col._id, artwork.metObjectId)
        : await addArtworkToCollection(col._id, artwork);
      setCollections((old) => old.map((c) => (c._id === updated._id ? updated : c)));
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickCreate(event) {
    event.preventDefault();
    const clean = newName.trim();
    if (clean.length < 2 || creating) return;
    setCreating(true);
    setError('');
    try {
      const created = await createCollection({ name: clean, visibility: newVisibility });
      const withItem = await addArtworkToCollection(created._id, artwork);
      setCollections((old) => [withItem, ...(old ?? [])]);
      setNewName('');
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={openPicker}
          aria-label={`Save “${artwork.title}” to a collection`}
          title="Save to collection"
          className={`inline-flex size-8 items-center justify-center rounded-full border border-ink/15 bg-ivory/90 text-ink shadow-sm backdrop-blur-sm transition-colors hover:border-antique-gold hover:bg-ivory focus-visible:outline-2 focus-visible:outline-antique-gold ${className}`}
        >
          <BookmarkIcon filled={savedInCount > 0} />
        </button>
      ) : (
        <Button variant="secondary" onClick={openPicker} className={className}>
          <BookmarkIcon filled={savedInCount > 0} />
          <span>{savedInCount > 0 ? `Saved (${savedInCount})` : 'Save to collection'}</span>
        </Button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Save to collection">
        {!user ? (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">
              Log in to create personal collections and save your favorite artworks with one click.
            </p>
            <Button to="/login" state={{ from: location }}>
              Log in
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-ink-soft">
              Saving <span className="font-medium text-ink">“{artwork.title}”</span>
            </p>

            <ErrorMessage message={error} />

            {loading && !collections ? (
              <Spinner label="Loading your collections…" />
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {collections?.length === 0 && (
                  <p className="rounded-xl border border-dashed border-ink/20 px-4 py-6 text-center text-sm text-ink-soft">
                    You have no collections yet. Create your first one below.
                  </p>
                )}
                {collections?.map((col) => {
                  const saved = col.items.some((i) => i.metObjectId === artwork.metObjectId);
                  return (
                    <button
                      key={col._id}
                      type="button"
                      disabled={busyId === col._id}
                      onClick={() => toggleCollection(col)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        saved
                          ? 'border-ink bg-ink text-ivory'
                          : 'border-ink/15 bg-ivory text-ink hover:border-antique-gold hover:bg-sand/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{col.name}</p>
                        <p className={`text-xs ${saved ? 'text-ivory/80' : 'text-ink-soft'}`}>
                          {col.itemsCount} {col.itemsCount === 1 ? 'artwork' : 'artworks'} ·{' '}
                          {col.visibility === 'public' ? 'Public' : 'Private'}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-medium">
                        {busyId === col._id ? '…' : saved ? 'Saved' : '+ Save'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <form
              onSubmit={handleQuickCreate}
              className="space-y-3 border-t border-ink/10 pt-4"
            >
              <p className="text-xs font-medium tracking-[0.18em] text-ink-soft uppercase">
                New collection
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newName}
                  maxLength={80}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Collection name (e.g. Venetian Light)"
                  aria-label="New collection name"
                  className="min-w-0 flex-1 rounded-lg border border-ink/20 bg-ivory px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-antique-gold focus:outline-none"
                />
                <select
                  value={newVisibility}
                  onChange={(e) => setNewVisibility(e.target.value)}
                  aria-label="Collection visibility"
                  className="rounded-lg border border-ink/20 bg-ivory px-2.5 py-2 text-sm text-ink focus:border-antique-gold focus:outline-none"
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
                <Button
                  type="submit"
                  size="sm"
                  loading={creating}
                  disabled={newName.trim().length < 2}
                >
                  Create &amp; save
                </Button>
              </div>
            </form>

            <div className="text-right">
              <Link
                to="/collections"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-ink underline decoration-antique-gold underline-offset-4 hover:text-slate-blue"
              >
                Manage all my collections →
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
