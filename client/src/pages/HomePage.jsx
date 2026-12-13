// Home page (/): the idea of the site, featured exhibitions, the 6 most popular ones and a call to curate.
import { Link } from 'react-router';
import { listExhibitions } from '../api/exhibitions.js';
import ExhibitionGrid from '../components/exhibitions/ExhibitionGrid.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

function SectionHeader({ id, title, text, link }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <h2 id={id} className="font-serif text-3xl text-ink">
          {title}
        </h2>
        {text && <p className="mt-1 text-ink-soft">{text}</p>}
      </div>
      {link && (
        <Link
          to={link.to}
          className="rounded-sm text-sm font-medium text-ink underline decoration-brass underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass"
        >
          {link.label} →
        </Link>
      )}
    </div>
  );
}

function EmptyNote({ children }) {
  return (
    <p className="rounded-2xl border border-dashed border-ink/20 px-6 py-10 text-center text-ink-soft">
      {children}
    </p>
  );
}

export default function HomePage() {
  useDocumentTitle('');
  const { user } = useAuth();

  const featured = useFetch(({ signal }) =>
    listExhibitions({ featured: true, limit: 6 }, { signal })
  );
  const popular = useFetch(({ signal }) =>
    listExhibitions({ sort: 'popular', limit: 6 }, { signal })
  );

  // Guests sign up first and then land in the editor
  const curateLink = user
    ? { to: '/exhibitions/new' }
    : { to: '/register', state: { from: { pathname: '/exhibitions/new' } } };

  return (
    <main>
      <section className="border-b border-ink/10">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <p className="text-sm font-medium tracking-[0.2em] text-brass uppercase">
            A virtual gallery
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight text-ink sm:text-6xl">
            Everyone is the curator of their own museum.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-ink-soft">
            Pick artworks from The Met's open collection, hang them on the walls of a 3D room and
            invite anyone to walk through your exhibition.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button to="/explore" size="lg">
              Explore exhibitions
            </Button>
            <Button to="/collection" size="lg" variant="secondary">
              Browse the collection
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="featured-title">
        <SectionHeader
          id="featured-title"
          title="Featured exhibitions"
          text="Chosen by the Vernissage team."
        />
        <ExhibitionGrid
          exhibitions={featured.data?.items ?? null}
          loading={featured.loading}
          error={featured.error}
          onRetry={featured.reload}
          skeletonCount={2}
          columns="md:grid-cols-2"
          empty={<EmptyNote>No featured exhibitions yet.</EmptyNote>}
        />
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="popular-title">
        <SectionHeader
          id="popular-title"
          title="Most popular"
          text="The exhibitions visitors like the most."
          link={{ to: '/explore?sort=popular', label: 'See all' }}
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

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col items-start gap-6 rounded-3xl bg-ink px-6 py-10 text-cream sm:px-10 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 className="font-serif text-3xl">Curate your exhibition</h2>
            <p className="mt-2 text-cream/75">
              Choose up to 12 artworks, write a wall text for each one and publish your own room.
            </p>
          </div>
          <Link
            to={curateLink.to}
            state={curateLink.state}
            className="inline-flex shrink-0 items-center rounded-full bg-cream px-6 py-3 font-medium text-ink transition-colors hover:bg-cream-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
          >
            Curate your exhibition
          </Link>
        </div>
      </section>
    </main>
  );
}
