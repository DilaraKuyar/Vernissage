// Public curator page (/curators/:username): the curator's name, when they joined and their published
// exhibitions, with pages (?page=). Drafts and private details (email, role) never reach this page.
// An unknown username shows the 404 page.
import { useParams, useSearchParams } from 'react-router';
import { getCurator } from '../api/curators.js';
import { getApiError } from '../api/http.js';
import ExhibitionGrid from '../components/exhibitions/ExhibitionGrid.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, pluralize } from '../utils/format.js';
import NotFoundPage from './NotFoundPage.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const PAGE_SIZE = 12;

// A 404 is an answer here ("no such curator"), not an error to retry
async function loadCurator(username, page, signal) {
  try {
    return await getCurator(username, { page, limit: PAGE_SIZE }, { signal });
  } catch (err) {
    if (getApiError(err).status === 404) return { notFound: true };
    throw err;
  }
}

function HeaderSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="h-3 w-20 animate-pulse rounded bg-cream-dark" />
      <div className="mt-3 h-10 w-56 max-w-full animate-pulse rounded bg-cream-dark" />
      <div className="mt-3 h-4 w-64 max-w-full animate-pulse rounded bg-cream-dark" />
    </div>
  );
}

export default function CuratorPage() {
  const { username } = useParams();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1);
  const { user } = useAuth();

  const { data, loading, error, reload } = useFetch(
    ({ signal }) => loadCurator(username, page, signal),
    [username, page]
  );
  // Only one component sets the title at a time: NotFoundPage does it for an unknown curator
  useDocumentTitle(data?.notFound ? null : `${username} · Curator`);

  if (data?.notFound) {
    return (
      <NotFoundPage
        title="Curator not found"
        documentTitle="Curator not found"
        message={`There is no curator called “${username}”. The account may have been deleted.`}
      />
    );
  }

  const curator = data?.curator;
  const exhibitions = data?.exhibitions;
  const isMe = user && curator && user.username === curator.username;

  function changePage(next) {
    setParams(next > 1 ? { page: String(next) } : {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      {error && !curator ? (
        <ErrorMessage message={error} onRetry={reload} />
      ) : (
        <>
          <header className="flex flex-wrap items-end justify-between gap-4">
            {curator ? (
              <div className="min-w-0">
                <p className="text-xs tracking-[0.3em] text-ink-soft uppercase">Curator</p>
                <h1 className="mt-2 font-serif text-4xl break-words text-ink">
                  {curator.username}
                </h1>
                <p className="mt-2 text-ink-soft">
                  Member since{' '}
                  <time dateTime={curator.memberSince}>{formatDate(curator.memberSince)}</time>
                  <span aria-hidden="true"> · </span>
                  {pluralize(exhibitions.total, 'published exhibition')}
                </p>
                {curator.bio && <p className="mt-4 max-w-2xl text-ink">{curator.bio}</p>}
              </div>
            ) : (
              <HeaderSkeleton />
            )}
            {isMe && (
              <Button to="/profile" variant="secondary" size="sm">
                Edit your profile
              </Button>
            )}
          </header>

          <h2 className="sr-only">Exhibitions</h2>
          <ExhibitionGrid
            className="mt-10"
            exhibitions={exhibitions?.items ?? null}
            loading={loading}
            error={curator ? error : ''}
            onRetry={reload}
            skeletonCount={3}
            showCurator={false}
            empty={
              <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-14 text-center">
                <p className="font-serif text-2xl text-ink">
                  {page > 1 ? `There is nothing on page ${page}` : 'No published exhibitions yet'}
                </p>
                <p className="mt-2 text-ink-soft">
                  {page > 1
                    ? 'This curator has fewer exhibitions than that.'
                    : `When ${curator?.username ?? 'this curator'} publishes an exhibition, it will appear here.`}
                </p>
                {page > 1 ? (
                  <Button onClick={() => changePage(1)} variant="secondary" className="mt-6">
                    Go to the first page
                  </Button>
                ) : (
                  <Button to="/explore" variant="secondary" className="mt-6">
                    Explore other exhibitions
                  </Button>
                )}
              </div>
            }
          />

          {!error && exhibitions?.items.length > 0 && (
            <Pagination
              page={page}
              total={exhibitions.total}
              limit={exhibitions.limit ?? PAGE_SIZE}
              onPageChange={changePage}
              className="mt-10"
            />
          )}
        </>
      )}
    </main>
  );
}
