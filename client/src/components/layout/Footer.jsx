// Editorial museum footer: pure serif wordmark, quick navigation, and The Met Open Access (CC0) attribution.
import { Link } from 'react-router';

const OPEN_ACCESS_URL =
  'https://www.metmuseum.org/about-the-met/policies-and-documents/open-access';

export default function Footer() {
  return (
    <footer className="border-t border-ink/10 bg-sand/45">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 pt-8 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <p className="text-ink">
            <span className="font-serif text-lg font-medium">Vernissage</span>{' '}
            <span className="text-ink-soft">· a virtual museum</span>
          </p>
          <p className="text-xs text-ink-soft">
            Artworks from{' '}
            <a
              href={OPEN_ACCESS_URL}
              target="_blank"
              rel="noreferrer"
              className="text-ink underline decoration-antique-gold underline-offset-4 hover:decoration-2"
            >
              The Met Open Access
            </a>{' '}
            collection, free to use under CC0.
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-6 text-sm">
          <Link to="/explore" className="transition-colors hover:text-ink">
            Explore
          </Link>
          <Link to="/collection" className="transition-colors hover:text-ink">
            Collection
          </Link>
          <Link to="/exhibitions/new" className="transition-colors hover:text-ink">
            Curate
          </Link>
        </nav>
      </div>
    </footer>
  );
}
