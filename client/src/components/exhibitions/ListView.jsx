// List view of an exhibition (the default on phones and without WebGL): artworks in slot order with image,
// title, artist, date and the curator's wall text; one column on phones, two on wide screens.
import { useState } from 'react';
import { getOrderedItems } from '../gallery3d/utils/exhibitionItems.js';
import { getArtistLine, resolveImageUrl } from '../gallery3d/utils/artworkInfo.js';

// Shows the image, or a quiet placeholder when it cannot be loaded.
function ArtworkImage({ artwork }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-cream-dark text-xs text-ink-soft">
        Image could not be loaded
      </div>
    );
  }
  return (
    // The image is letterboxed inside a fixed 4:3 box so portrait and landscape works line up.
    <div className="relative aspect-[4/3] overflow-hidden bg-cream-dark">
      <img
        src={resolveImageUrl(artwork.imageUrl)}
        alt={artwork.title || 'Untitled artwork'}
        loading="lazy"
        onError={() => setFailed(true)}
        className="absolute inset-0 h-full w-full object-contain p-3"
      />
    </div>
  );
}

// exhibition: same shape as GalleryScene's prop (GET /api/exhibitions/:id); onOpen3D: optional "Open in 3D" action.
export default function ListView({ exhibition, onOpen3D }) {
  const items = getOrderedItems(exhibition?.items);

  return (
    <section className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs tracking-[0.3em] text-ink-soft uppercase">
          {items.length} {items.length === 1 ? 'artwork' : 'artworks'}
        </p>
        {onOpen3D && (
          <button
            type="button"
            onClick={onOpen3D}
            className="bg-ink px-5 py-2.5 text-sm tracking-wide text-cream transition hover:bg-ink/85"
          >
            Open in 3D
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="mt-6 text-sm text-ink-soft">This exhibition has no artworks yet.</p>
      ) : (
        <ol className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {items.map((item, index) => (
            <li
              key={item.artwork.itemKey ?? item.slot}
              className="flex flex-col border border-cream-dark bg-cream"
            >
              <ArtworkImage artwork={item.artwork} />
              <div className="flex flex-1 flex-col p-5">
                <p className="text-[11px] tracking-[0.3em] text-ink-soft uppercase">
                  Artwork {index + 1}
                </p>
                <h3 className="mt-2 font-serif text-xl leading-snug text-ink">
                  {item.artwork.title || 'Untitled'}
                </h3>
                <p className="mt-1 text-sm text-ink-soft">
                  {getArtistLine(item.artwork)}
                  {item.artwork.date && ` · ${item.artwork.date}`}
                </p>
                {item.wallText && (
                  <>
                    <div className="my-4 h-px w-10 bg-brass" />
                    <p className="font-serif text-[15px] leading-relaxed whitespace-pre-line text-ink italic">
                      {item.wallText}
                    </p>
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
