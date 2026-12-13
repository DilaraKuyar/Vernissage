// Card for one artwork (ArtworkSummary). If onSelect is given, clicking the card calls it
// (D uses this in ArtworkPicker). Otherwise the card links to the artwork page.
import { Link } from 'react-router';
import { apiAssetUrl } from '../../api/collection.js';

export default function ArtworkCard({ artwork, onSelect, selected = false }) {
  const content = (
    <>
      <div className="aspect-square overflow-hidden bg-neutral-100">
        <img
          src={apiAssetUrl(artwork.imageUrl)}
          alt={artwork.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="p-3 text-left">
        <h3 className="line-clamp-2 text-sm font-semibold text-neutral-900">{artwork.title}</h3>
        <p className="mt-1 line-clamp-1 text-xs text-neutral-600">
          {artwork.artist || 'Unknown artist'}
        </p>
        {artwork.date && <p className="text-xs text-neutral-400">{artwork.date}</p>}
      </div>
    </>
  );

  const className = `group block overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md ${
    selected ? 'border-neutral-900 ring-2 ring-neutral-900' : 'border-neutral-200'
  }`;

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
    <Link to={`/collection/${artwork.metObjectId}`} className={className}>
      {content}
    </Link>
  );
}
