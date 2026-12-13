// Artwork page (/collection/:metObjectId): big image, details, source link,
// "Add to my exhibition" and "Paint my photo in this style" (opens PhotoStudio).
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getArtwork, getErrorMessage, metImageUrl } from '../api/collection.js';
import {
  getExhibition,
  getMyExhibitions,
  toItemRefs,
  updateExhibition,
} from '../api/exhibitions.js';
import PhotoStudio from '../components/editor/PhotoStudio.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const MAX_SLOTS = 12;

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div className="border-b border-neutral-200 py-2">
      <dt className="text-xs uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className="text-neutral-900">{value}</dd>
    </div>
  );
}

// Grey shapes in the page's own layout (picture, title, artist, details, buttons) while the artwork loads
function ArtworkSkeleton() {
  return (
    <main
      className="mx-auto grid max-w-6xl animate-pulse gap-8 px-4 py-8 lg:grid-cols-[3fr_2fr]"
      aria-busy="true"
    >
      <span className="sr-only" role="status">
        Loading the artwork…
      </span>
      <div className="aspect-4/5 max-h-[75vh] w-full rounded-xl bg-cream-dark" />
      <div aria-hidden="true">
        <div className="h-3 w-24 rounded bg-cream-dark" />
        <div className="mt-4 h-9 w-4/5 rounded bg-cream-dark" />
        <div className="mt-3 h-5 w-1/2 rounded bg-cream-dark" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-20 rounded bg-cream-dark" />
              <div className="h-4 w-2/3 rounded bg-cream-dark" />
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <div className="h-10 w-44 rounded-lg bg-cream-dark" />
          <div className="h-10 w-52 rounded-lg bg-cream-dark" />
        </div>
      </div>
    </main>
  );
}

export default function ArtworkPage() {
  const { metObjectId } = useParams();
  const [artwork, setArtwork] = useState(null);
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  useDocumentTitle(artwork ? artwork.title : error ? 'Artwork not found' : 'Artwork');

  // "Add to my exhibition" state
  const [myExhibitions, setMyExhibitions] = useState(null); // null = list not opened yet
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'ok' | 'error', text, link? }

  const [studioOpen, setStudioOpen] = useState(false);

  // Load the artwork when the page opens (or the id changes)
  useEffect(() => {
    let active = true;
    setArtwork(null);
    setError('');
    setMyExhibitions(null);
    setMessage(null);
    getArtwork(metObjectId)
      .then((data) => active && setArtwork(data))
      .catch((err) => active && setError(getErrorMessage(err, 'Artwork not found.')));
    return () => {
      active = false;
    };
  }, [metObjectId, reloadCount]);

  async function openExhibitionList() {
    setMessage(null);
    try {
      setMyExhibitions(await getMyExhibitions());
    } catch (err) {
      const text =
        err?.response?.status === 401
          ? 'Please log in to add artworks to your exhibitions.'
          : getErrorMessage(err);
      setMessage({ type: 'error', text });
    }
  }

  // Puts this artwork in the first empty wall slot of the chosen exhibition
  async function addToExhibition(exhibition) {
    setAdding(true);
    setMessage(null);
    try {
      const detail = await getExhibition(exhibition._id);
      const refs = toItemRefs(detail.items);
      if (refs.some((r) => r.source === 'met' && r.metObjectId === artwork.metObjectId)) {
        setMessage({ type: 'error', text: `This artwork is already in “${exhibition.title}”.` });
        return;
      }
      const usedSlots = new Set(refs.map((r) => r.slot));
      const freeSlot = Array.from({ length: MAX_SLOTS }, (_, i) => i).find(
        (i) => !usedSlots.has(i)
      );
      if (freeSlot === undefined) {
        setMessage({ type: 'error', text: `“${exhibition.title}” is full (12 artworks).` });
        return;
      }
      refs.push({ source: 'met', metObjectId: artwork.metObjectId, slot: freeSlot, wallText: '' });
      // Sending items alone would reset the cover to the first Met artwork; keep the curator's choice
      await updateExhibition(exhibition._id, {
        items: refs,
        coverMetObjectId: detail.coverMetObjectId ?? null,
      });
      setMessage({
        type: 'ok',
        text: `Added to “${exhibition.title}” (wall slot ${freeSlot + 1}).`,
        link: `/exhibitions/${exhibition._id}/edit`,
      });
      setMyExhibitions(null);
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setAdding(false);
    }
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-red-700">{error}</p>
        <div className="mt-4 flex justify-center gap-4">
          <button type="button" onClick={() => setReloadCount((n) => n + 1)} className="underline">
            Try again
          </button>
          <Link to="/collection" className="underline">
            Back to the collection
          </Link>
        </div>
      </main>
    );
  }

  if (!artwork) return <ArtworkSkeleton />;

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[3fr_2fr]">
      <div className="flex items-start justify-center rounded-xl bg-neutral-100 p-4">
        <img
          src={metImageUrl(artwork.metObjectId, 'large')}
          alt={artwork.title}
          className="max-h-[75vh] w-auto object-contain shadow-lg"
        />
      </div>

      <section>
        <Link to="/collection" className="text-sm text-neutral-500 hover:underline">
          ← Collection
        </Link>
        <h1 className="mt-2 font-serif text-3xl text-neutral-900">{artwork.title}</h1>
        <p className="mt-1 text-lg text-neutral-700">{artwork.artist || 'Unknown artist'}</p>

        <dl className="mt-6">
          <Detail label="Date" value={artwork.date} />
          <Detail label="Medium" value={artwork.medium} />
          <Detail label="Culture" value={artwork.culture} />
          <Detail label="Department" value={artwork.department} />
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={openExhibitionList}
            className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white hover:bg-neutral-700"
          >
            Add to my exhibition
          </button>
          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            className="rounded-lg border border-neutral-300 px-4 py-2 hover:bg-neutral-50"
          >
            Paint my photo in this style
          </button>
        </div>

        {/* List of my exhibitions to choose from */}
        {myExhibitions && (
          <div className="mt-4 rounded-xl border border-neutral-200 p-3">
            {myExhibitions.length === 0 ? (
              <p className="text-sm text-neutral-600">
                You have no exhibitions yet.{' '}
                <Link to="/exhibitions/new" className="underline">
                  Create one
                </Link>
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {myExhibitions.map((ex) => (
                  <li key={ex._id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-sm">
                      {ex.title}{' '}
                      <span className="text-neutral-400">
                        ({ex.itemsCount}/{MAX_SLOTS}, {ex.status})
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={adding || ex.itemsCount >= MAX_SLOTS}
                      onClick={() => addToExhibition(ex)}
                      className="rounded-md border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-50 disabled:opacity-40"
                    >
                      Add here
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {message && (
          <p
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 rounded-lg p-3 text-sm ${
              message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-800'
            }`}
          >
            {message.text}{' '}
            {message.link && (
              <Link to={message.link} className="underline">
                Open the editor
              </Link>
            )}
          </p>
        )}

        <p className="mt-8 text-xs text-neutral-500">
          Source: The Metropolitan Museum of Art, CC0.{' '}
          {artwork.objectURL && (
            <a href={artwork.objectURL} target="_blank" rel="noreferrer" className="underline">
              View on metmuseum.org ↗
            </a>
          )}
        </p>
      </section>

      <PhotoStudio
        open={studioOpen}
        initialStyle={{
          metObjectId: artwork.metObjectId,
          title: artwork.title,
          artist: artwork.artist,
        }}
        saveLabel="Save to my artworks"
        onClose={() => setStudioOpen(false)}
        onSave={(saved) => {
          setStudioOpen(false);
          setMessage({ type: 'ok', text: `“${saved.title}” was saved to your artworks.` });
        }}
      />
    </main>
  );
}
