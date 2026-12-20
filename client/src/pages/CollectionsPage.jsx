// Personal Collections page (/collections and /collections/:id):
// Create & edit collections (name, description, custom or artwork cover, public/private visibility),
// edit per-artwork notes, remove artworks, and move artworks between collections.
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { apiAssetUrl } from '../api/collection.js';
import {
  createCollection,
  deleteCollection,
  deleteCollectionCover,
  getCollection,
  getMyCollections,
  moveArtworkToCollection,
  removeArtworkFromCollection,
  toggleCollectionLike,
  updateCollection,
  updateCollectionArtwork,
  uploadCollectionCover,
} from '../api/collections.js';
import { getApiError } from '../api/http.js';
import LikeButton from '../components/exhibitions/LikeButton.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Input from '../components/ui/Input.jsx';
import Modal from '../components/ui/Modal.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { pluralize } from '../utils/format.js';
import { curatorPath } from '../utils/paths.js';
import NotFoundPage from './NotFoundPage.jsx';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const COVER_MAX_SIDE = 960;

async function prepareCoverBlob(file) {
  let source;
  if ('createImageBitmap' in window) {
    try {
      source = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      source = null;
    }
  }
  if (!source) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      source = img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  try {
    const w = source.naturalWidth || source.width;
    const h = source.naturalHeight || source.height;
    const scale = Math.min(1, COVER_MAX_SIDE / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    canvas.getContext('2d').drawImage(source, 0, 0, cw, ch);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    if (!blob) throw new Error('Could not process this cover image.');
    return blob;
  } finally {
    if (source && typeof source.close === 'function') source.close();
  }
}

function VisibilityBadge({ visibility }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
        visibility === 'public'
          ? 'bg-olive text-ivory'
          : 'border border-ink/20 bg-sand/75 text-ink'
      }`}
    >
      {visibility === 'public' ? 'Public' : 'Private'}
    </span>
  );
}

function CollectionFormModal({
  open,
  onClose,
  initial = null,
  defaultVisibility = 'private',
  onSaved,
}) {
  const descId = useId();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [visibility, setVisibility] = useState(initial?.visibility ?? defaultVisibility);
  const [coverFile, setCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? '');
    setDescription(initial?.description ?? '');
    setVisibility(initial?.visibility ?? defaultVisibility);
    setCoverFile(null);
    setError('');
  }, [open, initial, defaultVisibility]);

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('Collection name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      let saved = initial
        ? await updateCollection(initial._id, {
            name: cleanName,
            description: description.trim(),
            visibility,
          })
        : await createCollection({
            name: cleanName,
            description: description.trim(),
            visibility,
          });
      if (coverFile) {
        const blob = await prepareCoverBlob(coverFile);
        saved = await uploadCollectionCover(saved._id, blob);
      }
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(getApiError(err, err.message || 'Could not save collection.').message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title={initial ? 'Edit collection' : 'New collection'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Collection name"
          value={name}
          maxLength={80}
          placeholder="e.g. Dutch Golden Age Light"
          onChange={(e) => setName(e.target.value)}
        />

        <div>
          <label htmlFor={descId} className="mb-1 block text-sm font-medium text-ink">
            Description
          </label>
          <textarea
            id={descId}
            rows={3}
            maxLength={500}
            value={description}
            placeholder="Describe the mood, theme, or inspiration behind this collection…"
            onChange={(e) => setDescription(e.target.value)}
            className="block w-full resize-y rounded-lg border border-ink/20 bg-ivory px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-antique-gold focus:outline-none"
          />
          <p className="mt-1 text-right text-xs text-ink-soft">{description.length}/500</p>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Visibility</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'private', label: 'Private', detail: 'Only visible to you' },
              { id: 'public', label: 'Public', detail: 'Shown on your curator profile' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={visibility === opt.id}
                onClick={() => setVisibility(opt.id)}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  visibility === opt.id
                    ? 'border-ink bg-ink text-ivory'
                    : 'border-ink/15 bg-ivory text-ink hover:border-antique-gold'
                }`}
              >
                <span className="block text-sm font-medium">{opt.label}</span>
                <span
                  className={`block text-xs ${visibility === opt.id ? 'text-ivory/80' : 'text-ink-soft'}`}
                >
                  {opt.detail}
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <p className="mb-1 text-sm font-medium text-ink">Cover image (optional)</p>
          <input
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-ink-soft file:mr-3 file:rounded-full file:border file:border-ink/20 file:bg-sand/60 file:px-3.5 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:bg-sand"
          />
          <p className="mt-1 text-xs text-ink-soft">
            Leave empty to use the first saved artwork or pick any artwork inside the collection.
          </p>
        </div>

        <ErrorMessage message={error} />

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {initial ? 'Save changes' : 'Create collection'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Public or owner view of a single collection (/collections/:id)
export function CollectionDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collection, setCollection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [likePending, setLikePending] = useState(false);

  useDocumentTitle(collection ? collection.name : 'Collection');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError('');
    getCollection(id, { signal: controller.signal })
      .then((data) => setCollection(data))
      .catch((err) => {
        if (controller.signal.aborted) return;
        const apiErr = getApiError(err);
        if (apiErr.status === 404) setNotFound(true);
        else setError(apiErr.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  async function handleLikeCollection() {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setLikePending(true);
    try {
      const { liked, likesCount } = await toggleCollectionLike(id);
      setCollection((old) => (old ? { ...old, likedByMe: liked, likesCount } : old));
    } catch {
      // Keep previous state on transient error
    } finally {
      setLikePending(false);
    }
  }

  if (notFound) {
    return (
      <NotFoundPage
        title="Collection not found"
        documentTitle="Collection not found"
        message="This collection may be private or no longer exists."
      />
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      {loading ? (
        <Spinner label="Loading collection…" />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : (
        collection && (
          <>
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-8">
              <div className="max-w-2xl">
                <div className="flex items-center gap-3">
                  <VisibilityBadge visibility={collection.visibility} />
                  {collection.owner?.username && (
                    <span className="text-xs text-ink-soft">
                      curated by{' '}
                      <Link
                        to={curatorPath(collection.owner.username)}
                        className="font-medium text-ink underline decoration-antique-gold underline-offset-4"
                      >
                        {collection.owner.username}
                      </Link>
                    </span>
                  )}
                </div>
                <h1 className="mt-3 font-serif text-4xl font-normal text-ink sm:text-5xl">
                  {collection.name}
                </h1>
                {collection.description && (
                  <p className="mt-3 text-ink-soft">{collection.description}</p>
                )}
                <p className="mt-2 text-xs text-ink-soft">
                  {pluralize(collection.itemsCount, 'artwork')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {collection.visibility === 'public' && (
                  <LikeButton
                    liked={Boolean(collection.likedByMe)}
                    count={collection.likesCount ?? 0}
                    onClick={handleLikeCollection}
                    pending={likePending}
                  />
                )}
                {user && collection.owner?._id === user._id && (
                  <Button to="/collections" variant="secondary" size="sm">
                    Manage in my collections
                  </Button>
                )}
              </div>
            </header>

            {collection.items.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-ink/20 bg-ivory/75 px-6 py-14 text-center">
                <p className="font-serif text-xl text-ink-soft">
                  No artworks in this collection yet.
                </p>
              </div>
            ) : (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {collection.items.map((item) => (
                  <article
                    key={item.metObjectId}
                    className="overflow-hidden rounded-2xl border border-ink/10 bg-ivory/92 shadow-sm shadow-ink/5"
                  >
                    <Link to={`/collection/${item.metObjectId}`} className="block">
                      <div className="aspect-4/3 overflow-hidden bg-sand">
                        <img
                          src={apiAssetUrl(item.imageUrl)}
                          alt={item.title}
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                        />
                      </div>
                    </Link>
                    <div className="p-4">
                      <Link
                        to={`/collection/${item.metObjectId}`}
                        className="font-serif text-lg leading-snug text-ink hover:text-antique-gold"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 text-xs text-ink-soft">
                        {item.artist || 'Unknown artist'}
                        {item.date ? ` · ${item.date}` : ''}
                      </p>
                      {item.note && (
                        <p className="mt-2.5 border-t border-ink/10 pt-2.5 font-serif text-sm text-ink italic">
                          “{item.note}”
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )
      )}
    </main>
  );
}

export default function CollectionsPage() {
  useDocumentTitle('My collections');
  const { user } = useAuth();
  const [collections, setCollections] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingCol, setEditingCol] = useState(null);
  const [deletingCol, setDeletingCol] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Per-artwork note editing & move state
  const [editingNoteFor, setEditingNoteFor] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [moveTargets, setMoveTargets] = useState({});
  const [busyKey, setBusyKey] = useState('');
  const coverInputRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getMyCollections({ signal: controller.signal })
      .then((items) => {
        setCollections(items);
        if (items.length > 0) setSelectedId((prev) => prev ?? items[0]._id);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getApiError(err).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const active =
    collections?.find((c) => c._id === selectedId) ?? collections?.[0] ?? null;
  const otherCollections = collections
    ? collections.filter((c) => active && c._id !== active._id)
    : [];

  function replaceCollection(updated) {
    setCollections((old) => (old ?? []).map((c) => (c._id === updated._id ? updated : c)));
  }

  async function toggleVisibility(col) {
    setActionError('');
    setBusyKey(`vis:${col._id}`);
    try {
      const next = col.visibility === 'public' ? 'private' : 'public';
      replaceCollection(await updateCollection(col._id, { visibility: next }));
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setBusyKey('');
    }
  }

  async function handleQuickCoverUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !active) return;
    setActionError('');
    setBusyKey(`cover:${active._id}`);
    try {
      const blob = await prepareCoverBlob(file);
      replaceCollection(await uploadCollectionCover(active._id, blob));
    } catch (err) {
      setActionError(getApiError(err, err.message || 'Could not upload cover image.').message);
    } finally {
      setBusyKey('');
    }
  }

  async function handleRemoveCover(col) {
    setActionError('');
    setBusyKey(`cover:${col._id}`);
    try {
      replaceCollection(await deleteCollectionCover(col._id));
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setBusyKey('');
    }
  }

  async function handleSetArtworkAsCover(metObjectId) {
    if (!active) return;
    setActionError('');
    setBusyKey(`setcover:${metObjectId}`);
    try {
      replaceCollection(await updateCollection(active._id, { coverMetObjectId: metObjectId }));
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setBusyKey('');
    }
  }

  async function handleSaveNote(metObjectId) {
    if (!active) return;
    setActionError('');
    setBusyKey(`note:${metObjectId}`);
    try {
      replaceCollection(
        await updateCollectionArtwork(active._id, metObjectId, { note: noteDraft.trim() })
      );
      setEditingNoteFor(null);
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setBusyKey('');
    }
  }

  async function handleRemoveItem(metObjectId) {
    if (!active) return;
    setActionError('');
    setBusyKey(`rem:${metObjectId}`);
    try {
      replaceCollection(await removeArtworkFromCollection(active._id, metObjectId));
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setBusyKey('');
    }
  }

  async function handleMoveItem(metObjectId) {
    if (!active) return;
    const targetId = moveTargets[metObjectId] || otherCollections[0]?._id;
    if (!targetId) return;
    setActionError('');
    setBusyKey(`move:${metObjectId}`);
    try {
      const { source, target } = await moveArtworkToCollection(active._id, metObjectId, targetId);
      setCollections((old) =>
        (old ?? []).map((c) =>
          c._id === source._id ? source : c._id === target._id ? target : c
        )
      );
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setBusyKey('');
    }
  }

  async function confirmDeleteCollection() {
    if (!deletingCol) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteCollection(deletingCol._id);
      setCollections((old) => {
        const remaining = (old ?? []).filter((c) => c._id !== deletingCol._id);
        if (selectedId === deletingCol._id) setSelectedId(remaining[0]?._id ?? null);
        return remaining;
      });
      setDeletingCol(null);
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-4">
            <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
              Saved Artworks
            </p>
            <span
              aria-hidden="true"
              className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent"
            />
          </div>
          <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
            My Collections
          </h1>
          <p className="mt-2 text-ink-soft">
            Organize your saved artworks into public or private boards, add notes, and move pieces
            between collections.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>New collection</Button>
      </header>

      <ErrorMessage message={actionError} className="mt-6" />

      {loading ? (
        <div className="mt-10">
          <Spinner label="Loading your collections…" />
        </div>
      ) : error ? (
        <ErrorMessage message={error} className="mt-8" />
      ) : !collections || collections.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-ink/20 bg-ivory/80 px-6 py-16 text-center backdrop-blur-sm">
          <p className="font-serif text-2xl text-ink">No collections yet</p>
          <p className="mt-2 text-ink-soft">
            Create your first collection or click the bookmark icon on any artwork in The Met
            Collection.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setCreateOpen(true)}>Create your first collection</Button>
            <Button to="/collection" variant="secondary">
              Browse artworks
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[290px_minmax(0,1fr)] lg:items-start">
          {/* Sidebar list of user's collections */}
          <aside className="space-y-2.5" aria-label="Your collections">
            {collections.map((col) => {
              const selected = active?._id === col._id;
              return (
                <button
                  key={col._id}
                  type="button"
                  onClick={() => {
                    setSelectedId(col._id);
                    setEditingNoteFor(null);
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                    selected
                      ? 'border-ink bg-ink text-ivory shadow-md shadow-ink/15'
                      : 'border-ink/12 bg-ivory/85 text-ink hover:border-antique-gold hover:bg-ivory'
                  }`}
                >
                  <div className="size-13 shrink-0 overflow-hidden rounded-xl bg-sand">
                    {col.coverUrl ? (
                      <img
                        src={apiAssetUrl(col.coverUrl)}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center font-serif text-lg text-antique-gold">
                        {col.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-base font-medium">{col.name}</p>
                    <p
                      className={`mt-0.5 text-xs ${selected ? 'text-ivory/80' : 'text-ink-soft'}`}
                    >
                      {pluralize(col.itemsCount, 'artwork')} ·{' '}
                      {col.visibility === 'public' ? 'Public' : 'Private'}
                    </p>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Active collection workspace */}
          {active && (
            <section className="space-y-6 rounded-3xl border border-ink/12 bg-ivory/88 p-5 shadow-sm shadow-ink/5 backdrop-blur-md sm:p-7">
              <div className="flex flex-col gap-5 border-b border-ink/10 pb-6 sm:flex-row sm:items-start">
                <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-2xl border border-ink/10 bg-sand sm:w-44">
                  {active.coverUrl ? (
                    <img
                      src={apiAssetUrl(active.coverUrl)}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center font-serif text-3xl text-antique-gold">
                      {active.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <VisibilityBadge visibility={active.visibility} />
                    <span className="text-xs text-ink-soft">
                      {pluralize(active.itemsCount, 'artwork')}
                    </span>
                    {active.visibility === 'public' && (
                      <Link
                        to={`/collections/${active._id}`}
                        className="text-xs font-medium text-slate-blue underline underline-offset-4 hover:text-ink"
                      >
                        Public link ↗
                      </Link>
                    )}
                  </div>

                  <h2 className="mt-2 font-serif text-3xl text-ink">{active.name}</h2>
                  {active.description && (
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                      {active.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setEditingCol(active)}>
                      Edit details
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busyKey === `vis:${active._id}`}
                      onClick={() => toggleVisibility(active)}
                    >
                      Make {active.visibility === 'public' ? 'Private' : 'Public'}
                    </Button>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept={ACCEPTED_TYPES.join(',')}
                      onChange={handleQuickCoverUpload}
                      className="sr-only"
                      aria-label="Upload collection cover"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busyKey === `cover:${active._id}`}
                      onClick={() => coverInputRef.current?.click()}
                    >
                      {active.hasCustomCover ? 'Change cover' : 'Upload cover'}
                    </Button>
                    {active.hasCustomCover && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveCover(active)}
                      >
                        Reset cover
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="dangerGhost"
                      onClick={() => setDeletingCol(active)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>

              {active.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-12 text-center">
                  <p className="font-serif text-xl text-ink">This collection is empty</p>
                  <p className="mt-1.5 text-sm text-ink-soft">
                    Browse The Met Collection and click the bookmark button on any artwork to save
                    it here.
                  </p>
                  <Button to="/collection" variant="secondary" size="sm" className="mt-4">
                    Browse artworks
                  </Button>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {active.items.map((item) => {
                    const isCover =
                      !active.hasCustomCover && active.coverMetObjectId === item.metObjectId;
                    const isEditingNote = editingNoteFor === item.metObjectId;

                    return (
                      <article
                        key={item.metObjectId}
                        className="flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-ivory shadow-sm shadow-ink/5"
                      >
                        <Link to={`/collection/${item.metObjectId}`} className="block">
                          <div className="aspect-4/3 overflow-hidden bg-sand">
                            <img
                              src={apiAssetUrl(item.imageUrl)}
                              alt={item.title}
                              loading="lazy"
                              className="size-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                            />
                          </div>
                        </Link>

                        <div className="flex flex-1 flex-col p-4">
                          <Link
                            to={`/collection/${item.metObjectId}`}
                            className="line-clamp-2 font-serif text-lg leading-snug text-ink hover:text-antique-gold"
                          >
                            {item.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-ink-soft">
                            {item.artist || 'Unknown artist'}
                            {item.date ? ` · ${item.date}` : ''}
                          </p>

                          {/* Curator note edit / view */}
                          {isEditingNote ? (
                            <div className="mt-3 space-y-2">
                              <textarea
                                rows={2}
                                maxLength={300}
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                placeholder="Add a personal note about this artwork…"
                                className="block w-full rounded-lg border border-ink/20 bg-ivory px-2.5 py-1.5 text-xs text-ink focus:border-antique-gold focus:outline-none"
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  loading={busyKey === `note:${item.metObjectId}`}
                                  onClick={() => handleSaveNote(item.metObjectId)}
                                >
                                  Save note
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingNoteFor(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            item.note && (
                              <p className="mt-2.5 rounded-lg bg-sand/45 px-3 py-2 font-serif text-xs text-ink italic">
                                “{item.note}”
                              </p>
                            )
                          )}

                          {/* Actions: note, cover, move, remove */}
                          <div className="mt-auto space-y-2.5 border-t border-ink/10 pt-3.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              {!isEditingNote && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteFor(item.metObjectId);
                                    setNoteDraft(item.note || '');
                                  }}
                                  className="font-medium text-ink underline decoration-ink/25 underline-offset-4 hover:text-antique-gold"
                                >
                                  {item.note ? 'Edit note' : 'Add note'}
                                </button>
                              )}
                              {!isCover ? (
                                <button
                                  type="button"
                                  disabled={busyKey === `setcover:${item.metObjectId}`}
                                  onClick={() => handleSetArtworkAsCover(item.metObjectId)}
                                  className="font-medium text-ink-soft underline decoration-ink/20 underline-offset-4 hover:text-ink"
                                >
                                  Set as cover
                                </button>
                              ) : (
                                <span className="font-medium text-antique-gold">Cover image</span>
                              )}
                              <button
                                type="button"
                                disabled={busyKey === `rem:${item.metObjectId}`}
                                onClick={() => handleRemoveItem(item.metObjectId)}
                                className="ml-auto font-medium text-terracotta underline decoration-terracotta/35 underline-offset-4 hover:text-red-800"
                              >
                                Remove
                              </button>
                            </div>

                            {otherCollections.length > 0 && (
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label={`Move “${item.title}” to another collection`}
                                  value={moveTargets[item.metObjectId] || otherCollections[0]._id}
                                  onChange={(e) =>
                                    setMoveTargets((old) => ({
                                      ...old,
                                      [item.metObjectId]: e.target.value,
                                    }))
                                  }
                                  className="min-w-0 flex-1 rounded-lg border border-ink/15 bg-ivory px-2 py-1 text-xs text-ink focus:border-antique-gold focus:outline-none"
                                >
                                  {otherCollections.map((target) => (
                                    <option key={target._id} value={target._id}>
                                      Move to: {target.name}
                                    </option>
                                  ))}
                                </select>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={busyKey === `move:${item.metObjectId}`}
                                  onClick={() => handleMoveItem(item.metObjectId)}
                                >
                                  Move
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <CollectionFormModal
        open={createOpen}
        defaultVisibility={user?.settings?.defaultCollectionVisibility ?? 'private'}
        onClose={() => setCreateOpen(false)}
        onSaved={(created) => {
          setCollections((old) => [created, ...(old ?? [])]);
          setSelectedId(created._id);
        }}
      />

      <CollectionFormModal
        open={Boolean(editingCol)}
        initial={editingCol}
        onClose={() => setEditingCol(null)}
        onSaved={replaceCollection}
      />

      <Modal
        open={Boolean(deletingCol)}
        onClose={() => !deleting && setDeletingCol(null)}
        title="Delete this collection?"
      >
        <p className="text-ink-soft">
          “<span className="font-medium text-ink">{deletingCol?.name}</span>” and its saved artwork
          list will be deleted. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeletingCol(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDeleteCollection} loading={deleting}>
            Delete collection
          </Button>
        </div>
      </Modal>
    </main>
  );
}
