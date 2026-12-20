// Card for one exhibition: artwork-forward gallery presentation on neutral Ivory/Sand stone,
// letting the paintings' natural blues, greens, golds, and earth tones bring color to the page.
// Restrained accent tags use Antique Gold, Olive, Terracotta, and Slate Blue.
import { useState } from 'react';
import { Link } from 'react-router';
import { apiAssetUrl } from '../../api/collection.js';
import { formatNumber, pluralize } from '../../utils/format.js';
import { curatorPath } from '../../utils/paths.js';

const STATUS_STYLES = {
  draft: { label: 'Draft', className: 'bg-ivory/90 text-ink ring-1 ring-ink/15' },
  published: { label: 'Published', className: 'bg-olive text-ivory shadow-sm' },
};

const VISIBILITY_STYLES = {
  private: { label: 'Private', className: 'bg-ink/80 text-ivory ring-1 ring-ivory/20' },
  unlisted: { label: 'Unlisted', className: 'bg-slate-blue text-ivory shadow-sm' },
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
    <div className="flex size-full items-center justify-center bg-linear-to-br from-sand to-ivory">
      <div className="border-4 border-antique-gold/70 bg-ivory p-2 shadow-md shadow-ink/10">
        <div className="flex size-16 items-center justify-center border border-ink/10 bg-sand/60 sm:size-20">
          <span className="font-serif text-3xl text-antique-gold sm:text-4xl">{initial}</span>
        </div>
      </div>
    </div>
  );
}

// Warm Ivory/Sand shimmer in the same proportions as a card while exhibitions load
export function ExhibitionCardSkeleton() {
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-ink/10 bg-ivory/90 shadow-sm shadow-ink/5">
      <div className="aspect-4/3 animate-pulse bg-sand" />
      <div className="space-y-3 p-4">
        <div className="h-5 w-3/4 animate-pulse rounded bg-sand" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-sand/80" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-sand/70" />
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
  const { _id, title, owner, itemsCount = 0, likesCount = 0, featured, status, visibility } =
    exhibition;
  const [failedFor, setFailedFor] = useState(null);
  const resolvedCover = exhibition.coverImageUrl ? apiAssetUrl(exhibition.coverImageUrl) : '';
  const cover = resolvedCover && failedFor !== resolvedCover ? resolvedCover : '';
  const statusStyle = showStatus ? STATUS_STYLES[status] : null;
  const visibilityStyle = showStatus ? VISIBILITY_STYLES[visibility] : null;

  return (
    <article className="group flex w-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-ivory/92 shadow-[0_10px_28px_-14px_rgba(31,26,22,0.16)] backdrop-blur-xs transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-antique-gold/55 hover:shadow-[0_20px_42px_-16px_rgba(31,26,22,0.24)] has-[.card-link:focus-visible]:ring-2 has-[.card-link:focus-visible]:ring-antique-gold">
      <div className="relative flex flex-1 flex-col">
        <div className="relative aspect-4/3 overflow-hidden bg-sand">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              onError={() => setFailedFor(resolvedCover)}
              className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <CoverPlaceholder title={title} />
          )}

          {/* Soft bottom vignette on hover so the artwork feels gallery-lit */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-ink/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />

          {(featured || statusStyle || visibilityStyle) && (
            <div className="absolute top-3 left-3 flex flex-wrap gap-2">
              {featured && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1 text-xs font-medium tracking-wide text-ivory ring-1 ring-ivory/20 backdrop-blur-md">
                  <span className="size-1.5 rounded-full bg-antique-gold" aria-hidden="true" />
                  Featured
                </span>
              )}
              {statusStyle && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium tracking-wide ${statusStyle.className}`}
                >
                  {statusStyle.label}
                </span>
              )}
              {visibilityStyle && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium tracking-wide ${visibilityStyle.className}`}
                >
                  {visibilityStyle.label}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col p-5">
          <h3 className="line-clamp-2 font-serif text-xl leading-snug text-ink transition-colors group-hover:text-ink">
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
                className="relative z-10 rounded-sm underline-offset-2 transition-colors hover:text-slate-blue hover:underline focus-visible:outline-2 focus-visible:outline-antique-gold"
              >
                {owner.username}
              </Link>
            </p>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-2">
              <span className="rounded-full bg-sand/75 px-2.5 py-0.5 text-xs font-medium text-ink-soft">
                {pluralize(itemsCount, 'artwork')}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium">
                <span className="text-terracotta">
                  <HeartIcon />
                </span>
                {formatNumber(likesCount)}
                <span className="sr-only">{likesCount === 1 ? 'like' : 'likes'}</span>
              </span>
            </span>
            <span
              aria-hidden="true"
              className="text-xs font-medium text-antique-gold opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
            >
              Enter →
            </span>
          </div>
        </div>
      </div>

      {children && <div className="border-t border-ink/10 px-5 py-3">{children}</div>}
    </article>
  );
}
