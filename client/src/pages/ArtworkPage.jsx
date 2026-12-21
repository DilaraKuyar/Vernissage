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
import SaveToCollectionButton from '../components/collection/SaveToCollectionButton.jsx';
import PhotoStudio from '../components/editor/PhotoStudio.jsx';
import ArtworkPaletteNotes from '../components/ui/ArtworkPaletteNotes.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import { useAccessibility } from '../context/AccessibilityContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const MAX_SLOTS = 12;

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div className="border-b border-ink/10 py-3">
      <dt className="text-xs font-medium tracking-widest text-brass uppercase">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}

// Warm museum skeleton matching the page layout while the artwork loads
function ArtworkSkeleton() {
  return (
    <main
      className="mx-auto grid max-w-6xl animate-pulse gap-10 px-4 py-12 lg:grid-cols-[3fr_2fr]"
      aria-busy="true"
    >
      <span className="sr-only" role="status">
        Loading the artwork…
      </span>
      <div className="aspect-4/5 max-h-[75vh] w-full rounded-2xl bg-cream-dark" />
      <div aria-hidden="true">
        <div className="h-3 w-24 rounded bg-cream-dark" />
        <div className="mt-4 h-9 w-4/5 rounded bg-cream-dark" />
        <div className="mt-3 h-5 w-1/2 rounded bg-cream-dark" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-1.5 border-b border-ink/10 pb-3">
              <div className="h-3 w-20 rounded bg-cream-dark" />
              <div className="h-4 w-2/3 rounded bg-cream-dark" />
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <div className="h-10 w-44 rounded-full bg-cream-dark" />
          <div className="h-10 w-52 rounded-full bg-cream-dark" />
        </div>
      </div>
    </main>
  );
}

export default function ArtworkPage() {
  const { metObjectId } = useParams();
  const [artwork, setArtwork] = useState(null);
  const [imageSize, setImageSize] = useState('large');
  const [imageFailed, setImageFailed] = useState(false);
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  useDocumentTitle(artwork ? artwork.title : error ? 'Artwork not found' : 'Artwork');

  // "Add to my exhibition" state
  const [myExhibitions, setMyExhibitions] = useState(null); // null = list not opened yet
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'ok' | 'error', text, link? }

  const [studioOpen, setStudioOpen] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const { settings } = useAccessibility();
  const displayColors = settings.colorDescriptions || showColors;

  // Load the artwork when the page opens (or the id changes)
  useEffect(() => {
    let active = true;
    setArtwork(null);
    setImageSize('large');
    setImageFailed(false);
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
      <main className="mx-auto max-w-2xl px-4 py-16">
        <ErrorMessage message={error} onRetry={() => setReloadCount((n) => n + 1)} />
        <div className="mt-6 text-center">
          <Button to="/collection" variant="secondary">
            ← Back to the collection
          </Button>
        </div>
      </main>
    );
  }

  if (!artwork) return <ArtworkSkeleton />;

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[3fr_2fr]">
      <div className="flex items-center justify-center rounded-2xl border border-ink/10 bg-cream-dark/70 p-6 sm:p-8">
        {imageFailed ? (
          <div className="flex aspect-4/3 w-full items-center justify-center rounded-xl border border-ink/10 bg-cream text-sm text-ink-soft">
            Image unavailable
          </div>
        ) : (
          <img
            src={metImageUrl(artwork.metObjectId, imageSize)}
            alt={artwork.title}
            onError={() => {
              if (imageSize === 'large') setImageSize('small');
              else setImageFailed(true);
            }}
            className="max-h-[75vh] w-auto object-contain shadow-[0_14px_36px_-10px_rgba(31,26,22,0.28)] ring-1 ring-ink/15"
          />
        )}
      </div>

      <section>
        <Link
          to="/collection"
          className="inline-flex items-center gap-1 text-sm text-ink-soft transition-colors hover:text-ink"
        >
          ← Back to collection
        </Link>
        <h1 className="mt-3 font-serif text-3xl leading-tight text-ink sm:text-4xl">
          {artwork.title}
        </h1>
        <p className="mt-2 text-lg text-ink-soft">{artwork.artist || 'Unknown artist'}</p>

        <dl className="mt-6 border-t border-ink/10">
          <Detail label="Date" value={artwork.date} />
          <Detail label="Medium" value={artwork.medium} />
          <Detail label="Culture" value={artwork.culture} />
          <Detail label="Department" value={artwork.department} />
        </dl>

        {displayColors ? (
          <ArtworkPaletteNotes
            imageUrl={metImageUrl(artwork.metObjectId, 'small')}
            title={artwork.title}
            className="mt-5"
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowColors(true)}
            className="mt-4 text-xs font-medium text-ink-soft underline decoration-ink/30 underline-offset-4 transition-colors hover:text-ink"
          >
            Describe dominant colors
          </button>
        )}

        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={openExhibitionList}>Add to my exhibition</Button>
          <SaveToCollectionButton artwork={artwork} />
          <Button variant="secondary" onClick={() => setStudioOpen(true)}>
            Paint my photo in this style
          </Button>
        </div>

        {/* List of my exhibitions to choose from */}
        {myExhibitions && (
          <div className="mt-5 rounded-2xl border border-ink/15 bg-cream p-4 shadow-sm shadow-ink/5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-medium tracking-widest text-brass uppercase">
                Choose an exhibition
              </p>
              <button
                type="button"
                onClick={() => setMyExhibitions(null)}
                className="text-xs text-ink-soft underline underline-offset-2 hover:text-ink"
              >
                Close
              </button>
            </div>
            {myExhibitions.length === 0 ? (
              <p className="text-sm text-ink-soft">
                You have no exhibitions yet.{' '}
                <Link
                  to="/exhibitions/new"
                  className="font-medium text-ink underline underline-offset-2 hover:text-brass"
                >
                  Create one
                </Link>
              </p>
            ) : (
              <ul className="divide-y divide-ink/10">
                {myExhibitions.map((ex) => (
                  <li key={ex._id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-sm text-ink">
                      {ex.title}{' '}
                      <span className="text-ink-soft">
                        ({ex.itemsCount}/{MAX_SLOTS}, {ex.status})
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={adding || ex.itemsCount >= MAX_SLOTS}
                      onClick={() => addToExhibition(ex)}
                    >
                      Add here
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {message && (
          <p
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
              message.type === 'error'
                ? 'border-red-700/25 bg-red-700/5 text-red-700'
                : 'border-brass/35 bg-brass/10 text-ink'
            }`}
          >
            {message.text}{' '}
            {message.link && (
              <Link
                to={message.link}
                className="font-medium underline underline-offset-2 hover:text-brass"
              >
                Open the editor
              </Link>
            )}
          </p>
        )}

        <p className="mt-8 border-t border-ink/10 pt-4 text-xs text-ink-soft">
          Source: The Metropolitan Museum of Art, CC0.{' '}
          {artwork.objectURL && (
            <a
              href={artwork.objectURL}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink underline underline-offset-2 hover:text-brass"
            >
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
