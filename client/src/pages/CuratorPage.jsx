// Public curator page (/curators/:username): the curator's name, when they joined and their published
// exhibitions, with pages (?page=). Drafts and private details (email, role) never reach this page.
// An unknown username shows the 404 page.
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { apiAssetUrl } from '../api/collection.js';
import { getPublicCollectionsByCurator } from '../api/collections.js';
import { getCurator } from '../api/curators.js';
import { getApiError } from '../api/http.js';
import { getPublicPublicationsByCurator } from '../api/publications.js';
import ExhibitionGrid from '../components/exhibitions/ExhibitionGrid.jsx';
import FollowButton from '../components/social/FollowButton.jsx';
import FollowListModal from '../components/social/FollowListModal.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatNumber, pluralize } from '../utils/format.js';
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

  const [followState, setFollowState] = useState(null); // { isFollowing, followersCount }
  const [followError, setFollowError] = useState('');
  const [listModal, setListModal] = useState(null); // 'followers' | 'following' | null

  const { data, loading, error, reload } = useFetch(
    ({ signal }) => loadCurator(username, page, signal),
    [username, page, user?._id]
  );

  useEffect(() => {
    setFollowState(null);
    setFollowError('');
  }, [username, data?.curator?.followersCount, data?.curator?.isFollowing]);
  const publicCollections = useFetch(
    ({ signal }) => getPublicCollectionsByCurator(username, { signal }).catch(() => []),
    [username]
  );
  const publicPublications = useFetch(
    ({ signal }) => getPublicPublicationsByCurator(username, { signal }).catch(() => []),
    [username]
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
  const isFollowing = followState ? followState.isFollowing : Boolean(curator?.isFollowing);
  const followersCount = followState
    ? followState.followersCount
    : (curator?.followersCount ?? 0);
  const followingCount = curator?.followingCount ?? 0;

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
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-8">
            {curator ? (
              <div className="flex min-w-0 items-start gap-5">
                <Avatar
                  username={curator.username}
                  avatarUrl={curator.avatarUrl}
                  size="xl"
                  className="mt-1"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium tracking-[0.25em] text-brass uppercase">
                    Curator
                  </p>
                  <h1 className="mt-1.5 font-serif text-4xl break-words text-ink">
                    {curator.username}
                  </h1>
                  <p className="mt-2 text-ink-soft">
                    Member since{' '}
                    <time dateTime={curator.memberSince}>{formatDate(curator.memberSince)}</time>
                    <span aria-hidden="true"> · </span>
                    {pluralize(exhibitions.total, 'published exhibition')}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                    {curator.showFollowLists !== false ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setListModal('followers')}
                          className="rounded-sm text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-antique-gold"
                        >
                          <span className="font-semibold text-ink">
                            {formatNumber(followersCount)}
                          </span>{' '}
                          {followersCount === 1 ? 'follower' : 'followers'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setListModal('following')}
                          className="rounded-sm text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-antique-gold"
                        >
                          <span className="font-semibold text-ink">
                            {formatNumber(followingCount)}
                          </span>{' '}
                          following
                        </button>
                      </>
                    ) : (
                      <span className="text-ink-soft">
                        <span className="font-semibold text-ink">
                          {formatNumber(followersCount)}
                        </span>{' '}
                        {followersCount === 1 ? 'follower' : 'followers'}
                      </span>
                    )}
                  </div>
                  {curator.bio && <p className="mt-4 max-w-2xl text-ink">{curator.bio}</p>}
                </div>
              </div>
            ) : (
              <HeaderSkeleton />
            )}
            <div className="flex flex-wrap items-center gap-2">
              {curator && !isMe && (curator.allowFollows !== false || isFollowing) && (
                <FollowButton
                  username={curator.username}
                  isFollowing={isFollowing}
                  onChange={(nextFollowing, nextCount) => {
                    setFollowState({ isFollowing: nextFollowing, followersCount: nextCount });
                    if (curator.profileLocked && nextFollowing) reload();
                  }}
                  onError={setFollowError}
                />
              )}
              {isMe && (
                <Button to="/profile" variant="secondary" size="sm">
                  Edit your profile
                </Button>
              )}
            </div>
          </header>
          <ErrorMessage message={followError} className="mt-4" />

          {curator?.profileLocked ? (
            <div className="mt-10 rounded-2xl border border-ink/15 bg-ivory/85 px-6 py-14 text-center">
              <p className="font-serif text-2xl text-ink">This profile is for followers only</p>
              <p className="mt-2 text-sm text-ink-soft">
                Follow {curator.username} to view their bio, published exhibitions, and public
                collections.
              </p>
            </div>
          ) : (
            <>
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

          {publicCollections.data?.length > 0 && (
            <section className="mt-16 border-t border-ink/10 pt-12" aria-labelledby="curator-cols">
              <div className="mb-6 flex items-center gap-4">
                <h2 id="curator-cols" className="font-serif text-3xl text-ink">
                  Public Collections
                </h2>
                <span
                  aria-hidden="true"
                  className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent"
                />
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {publicCollections.data.map((col) => (
                  <Link
                    key={col._id}
                    to={`/collections/${col._id}`}
                    className="group overflow-hidden rounded-2xl border border-ink/10 bg-ivory/92 shadow-sm shadow-ink/5 transition-all hover:-translate-y-1 hover:border-antique-gold/55 hover:shadow-lg"
                  >
                    <div className="aspect-4/3 overflow-hidden bg-sand">
                      {col.coverUrl ? (
                        <img
                          src={apiAssetUrl(col.coverUrl)}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center font-serif text-3xl text-antique-gold">
                          {col.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-serif text-xl text-ink">{col.name}</h3>
                      {col.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{col.description}</p>
                      )}
                      <p className="mt-2.5 text-xs font-medium text-ink-soft">
                        {pluralize(col.itemsCount, 'artwork')}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {publicPublications.data?.length > 0 && (
            <section className="mt-16 border-t border-ink/10 pt-12" aria-labelledby="curator-pubs">
              <div className="mb-6 flex items-center gap-4">
                <h2 id="curator-pubs" className="font-serif text-3xl text-ink">
                  Editorial Publications
                </h2>
                <span
                  aria-hidden="true"
                  className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent"
                />
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {publicPublications.data.map((pub) => (
                  <Link
                    key={pub._id}
                    to={`/publications/${pub._id}`}
                    className="group overflow-hidden rounded-2xl border border-ink/10 bg-ivory/92 shadow-sm shadow-ink/5 transition-all hover:-translate-y-1 hover:border-antique-gold/55 hover:shadow-lg"
                  >
                    <div className="aspect-3/4 overflow-hidden bg-sand">
                      {pub.coverImageUrl ? (
                        <img
                          src={apiAssetUrl(pub.coverImageUrl)}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center font-serif text-3xl text-antique-gold">
                          {pub.title.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <p className="text-[10px] tracking-[0.2em] text-antique-gold uppercase">
                        {pub.issueNumber}
                      </p>
                      <h3 className="mt-1 font-serif text-xl text-ink">{pub.title}</h3>
                      {pub.subtitle && (
                        <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{pub.subtitle}</p>
                      )}
                      <p className="mt-2.5 text-xs font-medium text-ink-soft">
                        {pluralize(pub.pageCount || 0, 'page')}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
            </>
          )}
          {curator && curator.showFollowLists !== false && (
            <FollowListModal
              open={Boolean(listModal)}
              onClose={() => setListModal(null)}
              username={curator.username}
              kind={listModal || 'followers'}
            />
          )}
        </>
      )}
    </main>
  );
}
