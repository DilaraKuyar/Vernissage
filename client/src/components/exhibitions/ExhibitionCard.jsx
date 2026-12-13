// Card for one exhibition: cover, title, curator, artwork and like counts. The title's link covers the
// whole card (a stretched link), so the card opens the exhibition, while the curator's name is a link of
// its own on top of it (links cannot be nested).
import { useState } from 'react';
import { Link } from 'react-router';
import { apiAssetUrl } from '../../api/collection.js';
import { formatNumber, pluralize } from '../../utils/format.js';
import { curatorPath } from '../../utils/paths.js';

const STATUS_STYLES = {
  draft: { label: 'Draft', className: 'bg-cream/90 text-ink ring-1 ring-ink/15' },
  published: { label: 'Published', className: 'bg-brass text-cream' },
};

function HeartIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 fill-current">
      <path d="M10 17.3l-1.2-1.1C4.6 12.4 2 10 2 7.1 2 4.8 3.8 3 6.1 3c1.3 0 2.6.6 3.4 1.6l.5.6.5-.6C11.3 3.6 12.6 3 13.9 3 16.2 3 18 4.8 18 7.1c0 2.9-2.6 5.3-6.8 9.1L10 17.3z" />
    </svg>
  );
}

// No cover yet (or it failed to load): an empty frame with the exhibition's first letter
function CoverPlaceholder({ title }) {
  const initial = title?.trim().charAt(0).toUpperCase() || 'V';
  return (
    <div className="flex size-full items-center justify-center bg-linear-to-br from-cream-dark to-cream">
      <div className="border-4 border-brass/70 bg-cream p-2 shadow-md shadow-ink/10">
        <div className="flex size-16 items-center justify-center border border-ink/10 bg-cream-dark/60 sm:size-20">
          <span className="font-serif text-3xl text-brass sm:text-4xl">{initial}</span>
        </div>
      </div>
    </div>
  );
}

// Grey shapes in the same size as a card, shown while exhibitions are loading
export function ExhibitionCardSkeleton() {
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-ink/10 bg-cream">
      <div className="aspect-4/3 animate-pulse bg-cream-dark" />
      <div className="space-y-3 p-4">
        <div className="h-5 w-3/4 animate-pulse rounded bg-cream-dark" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-cream-dark" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-cream-dark" />
      </div>
    </div>
  );
}

// showStatus: show the Draft / Published label (on "My exhibitions").
// showCurator: show "by <curator>" (off on the curator's own page).
// children: extra controls under the card (for example Edit and Delete), outside the link.
export default function ExhibitionCard({
  exhibition,
  showStatus = false,
  showCurator = true,
  children,
}) {
  const { _id, title, owner, itemsCount = 0, likesCount = 0, featured, status } = exhibition;
  const [coverFailed, setCoverFailed] = useState(false);
  const cover =
    exhibition.coverImageUrl && !coverFailed ? apiAssetUrl(exhibition.coverImageUrl) : '';
  const statusStyle = showStatus ? STATUS_STYLES[status] : null;

  return (
    <article className="group flex w-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-cream shadow-sm shadow-ink/5 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink/10 has-[.card-link:focus-visible]:ring-2 has-[.card-link:focus-visible]:ring-brass">
      <div className="relative flex flex-1 flex-col">
        <div className="relative aspect-4/3 overflow-hidden bg-cream-dark">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              onError={() => setCoverFailed(true)}
              className="size-full object-cover transition duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <CoverPlaceholder title={title} />
          )}
          {(featured || statusStyle) && (
            <div className="absolute top-3 left-3 flex flex-wrap gap-2">
              {featured && (
                <span className="rounded-full bg-ink/85 px-2.5 py-1 text-xs font-medium tracking-wide text-cream">
                  Featured
                </span>
              )}
              {statusStyle && (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium tracking-wide ${statusStyle.className}`}
                >
                  {statusStyle.label}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="line-clamp-2 font-serif text-xl leading-snug text-ink">
            <Link
              to={`/exhibitions/${_id}`}
              className="card-link outline-none after:absolute after:inset-0 after:content-['']"
            >
              {title}
            </Link>
          </h3>
          {showCurator && owner?.username && (
            <p className="mt-1 text-sm text-ink-soft">
              by{' '}
              <Link
                to={curatorPath(owner.username)}
                className="relative z-10 rounded-sm underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-brass"
              >
                {owner.username}
              </Link>
            </p>
          )}
          <p className="mt-auto flex items-center gap-2 pt-3 text-sm text-ink-soft">
            <span>{pluralize(itemsCount, 'artwork')}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <span className="text-brass">
                <HeartIcon />
              </span>
              {formatNumber(likesCount)}
              <span className="sr-only">{likesCount === 1 ? 'like' : 'likes'}</span>
            </span>
          </p>
        </div>
      </div>

      {children && <div className="border-t border-ink/10 px-4 py-3">{children}</div>}
    </article>
  );
}
