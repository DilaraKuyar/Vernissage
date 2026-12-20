// Card for one artwork (ArtworkSummary). If onSelect is given, clicking the card calls it
// (used in ArtworkPicker and PhotoStudio). Otherwise the card links to the artwork page.
// variant="masonry" preserves the artwork's natural aspect ratio (no cropping) with a framed
// gallery-wall shadow, gentle hover lift, and a museum plaque caption that reveals on hover.
import { useState } from 'react';
import { Link } from 'react-router';
import { apiAssetUrl } from '../../api/collection.js';
import SaveToCollectionButton from './SaveToCollectionButton.jsx';

function BrokenImage({ title }) {
  const initial = title?.trim().charAt(0).toUpperCase() || 'M';
  return (
    <div className="flex aspect-4/3 w-full items-center justify-center bg-cream-dark/70">
      <div className="border-2 border-brass/50 bg-cream px-5 py-4">
        <span className="font-serif text-2xl text-brass">{initial}</span>
      </div>
    </div>
  );
}

export default function ArtworkCard({
  artwork,
  onSelect,
  selected = false,
  variant = 'compact',
}) {
  const [failed, setFailed] = useState(false);
  const isMasonry = variant === 'masonry';
  const artist = artwork.artist || 'Unknown artist';

  const content = isMasonry ? (
    <>
      <div className="relative overflow-hidden bg-cream-dark/65 p-2.5 sm:p-3">
        <div className="relative overflow-hidden bg-cream-dark ring-1 ring-ink/10">
          {failed ? (
            <BrokenImage title={artwork.title} />
          ) : (
            <img
              src={apiAssetUrl(artwork.imageUrl)}
              alt={artwork.title}
              loading="lazy"
              onError={() => setFailed(true)}
              className="block h-auto w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          )}

          {/* Museum plaque overlay revealed smoothly on hover / keyboard focus */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 bg-linear-to-t from-ink/90 via-ink/70 to-transparent px-3.5 pt-10 pb-3 text-left opacity-0 transition-all duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
          >
            {artwork.department && (
              <p className="truncate text-[10px] font-medium tracking-widest text-brass uppercase">
                {artwork.department}
              </p>
            )}
            <p className="mt-0.5 line-clamp-2 font-serif text-sm leading-snug text-cream">
              {artwork.title}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-cream/80">
              <span className="truncate">
                {artist}
                {artwork.date ? ` · ${artwork.date}` : ''}
              </span>
              <span className="shrink-0 font-medium text-brass">View →</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-ink/10 bg-cream px-4 py-3 text-left">
        <h3 className="line-clamp-2 font-serif text-base leading-snug text-ink transition-colors group-hover:text-brass">
          {artwork.title}
        </h3>
        <p className="mt-1 line-clamp-1 text-xs text-ink-soft">{artist}</p>
        {artwork.date && <p className="mt-0.5 text-xs text-ink-soft/80">{artwork.date}</p>}
      </div>
    </>
  ) : (
    <>
      <div className="aspect-square overflow-hidden bg-cream-dark">
        {failed ? (
          <BrokenImage title={artwork.title} />
        ) : (
          <img
            src={apiAssetUrl(artwork.imageUrl)}
            alt={artwork.title}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        )}
      </div>
      <div className="p-3 text-left">
        <h3 className="line-clamp-2 font-serif text-sm leading-snug text-ink">{artwork.title}</h3>
        <p className="mt-1 line-clamp-1 text-xs text-ink-soft">{artist}</p>
        {artwork.date && <p className="mt-0.5 text-xs text-ink-soft/80">{artwork.date}</p>}
      </div>
    </>
  );

  const baseFrame = isMasonry
    ? 'group block overflow-hidden rounded-2xl border bg-cream shadow-[0_6px_22px_-8px_rgba(31,26,22,0.16)] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-brass/45 hover:shadow-[0_18px_36px_-12px_rgba(31,26,22,0.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass'
    : 'group block overflow-hidden rounded-xl border bg-cream shadow-sm shadow-ink/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brass/45 hover:shadow-md hover:shadow-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass';

  const borderState = selected
    ? 'border-brass ring-2 ring-brass/60'
    : 'border-ink/12';

  const className = `${baseFrame} ${borderState}`;

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(artwork)}
        className={`${className} w-full`}
        aria-pressed={selected}
      >
        {content}
      </button>
    );
  }

  return (
    <div className="relative">
      <Link to={`/collection/${artwork.metObjectId}`} className={className}>
        {content}
      </Link>
      {isMasonry && (
        <div className="absolute top-4 right-4 z-10">
          <SaveToCollectionButton artwork={artwork} variant="icon" />
        </div>
      )}
    </div>
  );
}
