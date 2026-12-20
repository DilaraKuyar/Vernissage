// Home page (/): sunlit museum hero flowing into an architectural Ivory & Sand gallery hall
// with travertine plaster texture, classical arches, and a Corinthian column framing the margin.
// Neutral architectural ground lets the artworks' natural blues, greens, golds, and earth tones shine.
import { useState } from 'react';
import { Link } from 'react-router';
import { listExhibitions } from '../api/exhibitions.js';
import ExhibitionGrid from '../components/exhibitions/ExhibitionGrid.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useFetch } from '../hooks/useFetch.js';

const FEATURED_PAGE_SIZE = 3;

function EditorialSectionHeader({ id, eyebrow, title, text, right }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-4">
      <div className="max-w-2xl">
        {eyebrow && (
          <div className="flex items-center gap-4">
            <p className="text-xs font-medium tracking-[0.26em] text-ink-soft uppercase">
              {eyebrow}
            </p>
            <span
              aria-hidden="true"
              className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent sm:w-28"
            />
          </div>
        )}
        <h2
          id={id}
          className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl"
        >
          {title}
        </h2>
        {text && <p className="mt-2.5 text-base text-ink-soft">{text}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

function ArchitecturalDivider() {
  return (
    <div
      className="mx-auto flex max-w-6xl items-center gap-5 px-4 py-4 sm:px-6"
      aria-hidden="true"
    >
      <div className="h-px flex-1 bg-linear-to-r from-transparent via-antique-gold/45 to-ink/15" />
      <span className="size-1.5 rotate-45 bg-antique-gold/75" />
      <div className="h-px flex-1 bg-linear-to-l from-transparent via-antique-gold/45 to-ink/15" />
    </div>
  );
}

function EmptyNote({ children }) {
  return (
    <p className="rounded-2xl border border-dashed border-ink/20 bg-ivory/75 px-6 py-12 text-center text-ink-soft backdrop-blur-xs">
      {children}
    </p>
  );
}

export default function HomePage() {
  useDocumentTitle('');
  const { user } = useAuth();
  const [featuredOffset, setFeaturedOffset] = useState(0);

  const featured = useFetch(({ signal }) =>
    listExhibitions({ featured: true, limit: 9 }, { signal })
  );
  const popular = useFetch(({ signal }) =>
    listExhibitions({ sort: 'popular', limit: 6 }, { signal })
  );

  const allFeatured = featured.data?.items ?? null;
  const maxOffset = allFeatured ? Math.max(0, allFeatured.length - FEATURED_PAGE_SIZE) : 0;
  const safeOffset = Math.min(featuredOffset, maxOffset);
  const visibleFeatured = allFeatured
    ? allFeatured.slice(safeOffset, safeOffset + FEATURED_PAGE_SIZE)
    : null;
  const canPrev = safeOffset > 0;
  const canNext = safeOffset < maxOffset;

  // Play button jumps straight into a real featured exhibition when one exists
  const quickGalleryTarget = allFeatured?.[0]?._id
    ? `/exhibitions/${allFeatured[0]._id}`
    : '/explore?sort=popular';

  // Guests sign up first and then land in the editor
  const curateLink = user
    ? { to: '/exhibitions/new' }
    : { to: '/register', state: { from: { pathname: '/exhibitions/new' } } };

  return (
    <main className="relative overflow-x-clip">
      {/* Bright sunlit museum hero extending flush behind the slim top bar */}
      <section className="relative -mt-15 flex min-h-[min(90dvh,820px)] flex-col justify-between overflow-hidden bg-[#a89a8c] pt-24 pb-10 text-ivory sm:pt-28 sm:pb-12">
        <img
          src="/hero-gallery.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 size-full object-cover object-[70%_center] sm:object-center"
        />

        {/* Soft airy warm stone scrim on the left only — keeps the scene bright & luminous */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-r from-[#6b5d50]/44 via-[#8b7d6f]/14 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-[#66594c]/25 to-transparent"
        />
        {/* Gentle bottom luminous edge transitioning smoothly into the stone architecture below */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-ivory/35"
        />

        {/* Hero main copy */}
        <div className="relative z-10 mx-auto my-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h1 className="font-serif text-5xl leading-[1.05] font-normal tracking-tight text-ivory drop-shadow-[0_2px_18px_rgba(45,36,28,0.22)] sm:text-7xl">
              Step into
              <span className="mt-1 block italic">Art, Your Way</span>
            </h1>

            <p className="mt-6 max-w-lg text-base leading-relaxed text-ivory/92 drop-shadow-[0_1px_10px_rgba(45,36,28,0.2)] sm:text-lg">
              Explore, create and experience museum masterpieces in a whole new dimension — curated
              from The Met Open Access collection.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2.5 rounded-full bg-ivory px-7 py-3.5 text-sm font-medium text-ink shadow-lg shadow-ink/15 transition-all hover:-translate-y-0.5 hover:bg-sand hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold sm:text-base"
              >
                <span>Explore 3D Gallery</span>
                <span aria-hidden="true">→</span>
              </Link>

              <Link
                to={quickGalleryTarget}
                aria-label="Enter a featured 3D exhibition"
                title="Enter a featured 3D exhibition"
                className="inline-flex size-12 items-center justify-center rounded-full border border-ivory/45 bg-ivory/18 text-ivory backdrop-blur-md transition-all hover:scale-105 hover:border-ivory/75 hover:bg-ivory/28 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 size-4 fill-current">
                  <path d="M7.5 5.25 18.75 12 7.5 18.75V5.25Z" />
                </svg>
              </Link>

              <Link
                to="/collection"
                className="inline-flex items-center rounded-full border border-ivory/35 bg-ivory/14 px-5 py-3 text-sm font-medium text-ivory backdrop-blur-md transition-colors hover:border-ivory/60 hover:bg-ivory/24 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold"
              >
                Browse Collection
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom strip: serene right-aligned animated Scroll indicator */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl items-end justify-end px-4 sm:px-6 lg:px-8">
          <a
            href="#featured-section"
            className="group flex flex-col items-center gap-2 rounded-full px-2 py-1 text-ivory/85 transition-colors hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-antique-gold"
            aria-label="Scroll down to featured exhibitions"
          >
            <span className="text-[11px] font-medium tracking-[0.22em] uppercase">Scroll</span>
            <span
              aria-hidden="true"
              className="relative flex h-11 w-px justify-center overflow-hidden bg-ivory/35"
            >
              <span className="animate-scroll-drop h-2.5 w-1 rounded-full bg-ivory" />
            </span>
          </a>
        </div>
      </section>

      {/* Architectural Gallery Hall: continuous pale Ivory & Sand stone wall with classical arches & left Corinthian column */}
      <div className="relative overflow-x-clip border-t border-antique-gold/20">
        {/* Sticky full-viewport architectural hall backdrop so the column & arches never cut off mid-page */}
        <div
          aria-hidden="true"
          className="pointer-events-none sticky top-0 z-0 -mb-[100dvh] h-dvh w-full overflow-hidden"
        >
          <img
            src="/gallery-arch-bg.jpg"
            alt=""
            className="size-full object-cover object-left-top opacity-82"
          />
          <div className="absolute inset-0 bg-linear-to-r from-ivory/15 via-ivory/42 to-ivory/28" />
          <div className="absolute inset-0 bg-linear-to-b from-ivory/25 via-ivory/15 to-ivory/40" />
        </div>

        <section
          id="featured-section"
          aria-labelledby="featured-title"
          className="relative z-10 scroll-mt-20"
        >
          <div className="mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 sm:pt-24 sm:pb-24">
          <EditorialSectionHeader
            id="featured-title"
            eyebrow="Explore"
            title="Featured Exhibitions"
            text="Hand-picked rooms chosen by the Vernissage community."
            right={
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setFeaturedOffset((o) => Math.max(0, o - 1))}
                  disabled={!canPrev}
                  aria-label="Previous featured exhibitions"
                  className="inline-flex size-10 items-center justify-center rounded-full border border-ink/20 bg-ivory/75 text-ink backdrop-blur-sm transition-all hover:border-antique-gold hover:bg-ivory focus-visible:outline-2 focus-visible:outline-antique-gold disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setFeaturedOffset((o) => Math.min(maxOffset, o + 1))}
                  disabled={!canNext}
                  aria-label="Next featured exhibitions"
                  className="inline-flex size-10 items-center justify-center rounded-full border border-ink/20 bg-ivory/75 text-ink backdrop-blur-sm transition-all hover:border-antique-gold hover:bg-ivory focus-visible:outline-2 focus-visible:outline-antique-gold disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>
              </div>
            }
          />

          <ExhibitionGrid
            exhibitions={visibleFeatured}
            loading={featured.loading}
            error={featured.error}
            onRetry={featured.reload}
            skeletonCount={3}
            columns="md:grid-cols-2 lg:grid-cols-3"
            empty={<EmptyNote>No featured exhibitions yet.</EmptyNote>}
          />
        </div>
      </section>

      {/* Architectural transition strip with restrained palette accents (Antique Gold, Terracotta, Slate Blue) */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="grid gap-6 rounded-3xl border border-ink/10 bg-ivory/80 p-6 shadow-[0_12px_36px_-18px_rgba(31,26,22,0.12)] backdrop-blur-sm sm:grid-cols-3 sm:divide-x sm:divide-ink/10 sm:p-8">
          <div className="sm:pr-6">
            <span className="inline-flex items-center gap-2 text-[11px] font-medium tracking-[0.22em] text-antique-gold uppercase">
              <span className="size-1.5 rounded-full bg-antique-gold" aria-hidden="true" />
              01 · Curate
            </span>
            <p className="mt-2 font-serif text-xl text-ink">The Met Open Access</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Select from thousands of CC0 museum works and arrange up to 12 pieces across four
              walls.
            </p>
          </div>
          <div className="sm:px-6">
            <span className="inline-flex items-center gap-2 text-[11px] font-medium tracking-[0.22em] text-terracotta uppercase">
              <span className="size-1.5 rounded-full bg-terracotta" aria-hidden="true" />
              02 · Paint
            </span>
            <p className="mt-2 font-serif text-xl text-ink">Browser PhotoStudio</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Repaint your own photographs in the oil brushwork and palette of any Met masterpiece.
            </p>
          </div>
          <div className="sm:pl-6">
            <span className="inline-flex items-center gap-2 text-[11px] font-medium tracking-[0.22em] text-slate-blue uppercase">
              <span className="size-1.5 rounded-full bg-slate-blue" aria-hidden="true" />
              03 · Walk
            </span>
            <p className="mt-2 font-serif text-xl text-ink">Interactive 3D Rooms</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Walk freely, start a guided tour, and share visitor reactions in sunlit 3D galleries.
            </p>
          </div>
        </div>
      </section>

      <ArchitecturalDivider />

      {/* Second Gallery Hall: Most Popular */}
      <section
        className="relative z-10 mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-18"
        aria-labelledby="popular-title"
      >
        <EditorialSectionHeader
          id="popular-title"
          eyebrow="Visitor Favorites"
          title="Most Popular"
          text="The exhibitions visitors return to and admire the most."
          right={
            <Link
              to="/explore?sort=popular"
              className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-ivory/85 px-5 py-2 text-sm font-medium text-ink transition-colors hover:border-slate-blue hover:text-slate-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold"
            >
              <span>See all</span>
              <span aria-hidden="true">→</span>
            </Link>
          }
        />
        <ExhibitionGrid
          exhibitions={popular.data?.items ?? null}
          loading={popular.loading}
          error={popular.error}
          onRetry={popular.reload}
          skeletonCount={6}
          empty={<EmptyNote>No exhibitions have been published yet. Be the first!</EmptyNote>}
        />
      </section>

      {/* Closing architectural gallery CTA echoing the stone arches & pale olive botanical warmth */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 pt-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-antique-gold/30 bg-ivory px-6 py-12 text-ink shadow-[0_18px_48px_-22px_rgba(31,26,22,0.16)] sm:px-12 sm:py-16">
          <img
            src="/gallery-arch-bg.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full object-cover object-right opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-linear-to-r from-ivory/95 via-ivory/80 to-ivory/30"
          />
          <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <div className="flex items-center gap-3">
                <p className="text-xs font-medium tracking-[0.24em] text-olive uppercase">
                  Open Your Own Room
                </p>
                <span aria-hidden="true" className="h-px w-14 bg-antique-gold/60" />
              </div>
              <h2 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">
                Curate your <span className="italic">exhibition</span>
              </h2>
              <p className="mt-3 text-ink-soft">
                Hang up to 12 museum artworks or PhotoStudio oil paintings across four walls, write
                curatorial notes, and publish your own 3D room.
              </p>
            </div>
            <Link
              to={curateLink.to}
              state={curateLink.state}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-7 py-3.5 font-medium text-ivory shadow-md shadow-ink/15 transition-all hover:-translate-y-0.5 hover:bg-slate-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold"
            >
              <span>Curate your exhibition</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
      </div>
    </main>
  );
}
