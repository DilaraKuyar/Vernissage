// Personal Activity Feed & Following Management (/feed).
// Three tabs (?tab=feed|following|followers):
// - Activity Feed: new public exhibitions, public collections, likes, and comments from followed curators.
// - Following: search and manage who you follow (unfollow directly).
// - Followers: view everyone following you and follow back.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { apiAssetUrl } from '../api/collection.js';
import { getActivityFeed, getMyFollowers, getMyFollowing } from '../api/social.js';
import FollowButton from '../components/social/FollowButton.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, pluralize } from '../utils/format.js';
import { curatorPath } from '../utils/paths.js';

const FEED_FILTERS = [
  { id: 'all', label: 'All activity' },
  { id: 'exhibition', label: 'Exhibitions' },
  { id: 'collection', label: 'Collections' },
  { id: 'interaction', label: 'Likes & comments' },
];

function ActivityCard({ item }) {
  const actorUrl = curatorPath(item.actor.username);

  let verb = 'shared an update';
  let targetUrl = actorUrl;
  let targetTitle = '';
  let targetMeta = '';
  let coverUrl = null;
  let excerpt = '';

  if (item.type === 'exhibition') {
    verb = 'published a new exhibition';
    targetUrl = `/exhibitions/${item.exhibition._id}`;
    targetTitle = item.exhibition.title;
    targetMeta = pluralize(item.exhibition.itemsCount, 'artwork');
    coverUrl = item.exhibition.coverImageUrl;
    excerpt = item.exhibition.description;
  } else if (item.type === 'collection') {
    verb = 'updated a public collection';
    targetUrl = `/collections/${item.collection._id}`;
    targetTitle = item.collection.name;
    targetMeta = pluralize(item.collection.itemsCount, 'artwork');
    coverUrl = item.collection.coverUrl;
    excerpt = item.collection.description;
  } else if (item.type === 'like') {
    verb = 'liked an exhibition';
    targetUrl = `/exhibitions/${item.exhibition._id}`;
    targetTitle = item.exhibition.title;
    coverUrl = item.exhibition.coverImageUrl;
  } else if (item.type === 'comment') {
    verb = 'commented on an exhibition';
    targetUrl = `/exhibitions/${item.exhibition._id}`;
    targetTitle = item.exhibition.title;
    coverUrl = item.exhibition.coverImageUrl;
    excerpt = item.text;
  }

  return (
    <article className="rounded-2xl border border-ink/10 bg-ivory/92 p-5 shadow-xs backdrop-blur-xs transition-colors hover:border-antique-gold/45">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to={actorUrl} className="shrink-0">
            <Avatar username={item.actor.username} avatarUrl={item.actor.avatarUrl} size="sm" />
          </Link>
          <p className="min-w-0 text-sm text-ink-soft">
            <Link
              to={actorUrl}
              className="font-medium text-ink underline-offset-2 hover:underline"
            >
              {item.actor.username}
            </Link>{' '}
            {verb}
          </p>
        </div>
        <time dateTime={item.createdAt} className="shrink-0 text-xs text-ink-soft">
          {formatDate(item.createdAt)}
        </time>
      </div>

      <Link
        to={targetUrl}
        className="mt-4 flex flex-col gap-4 rounded-xl border border-ink/10 bg-sand/35 p-3.5 transition-colors hover:border-antique-gold/50 hover:bg-sand/50 sm:flex-row sm:items-center"
      >
        {coverUrl && (
          <img
            src={apiAssetUrl(coverUrl)}
            alt=""
            loading="lazy"
            className="h-24 w-full shrink-0 rounded-lg object-cover sm:h-20 sm:w-28"
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-serif text-lg text-ink">{targetTitle}</h3>
          {excerpt && (
            <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
              {item.type === 'comment' ? `“${excerpt}”` : excerpt}
            </p>
          )}
          {targetMeta && <p className="mt-1.5 text-xs font-medium text-ink-soft">{targetMeta}</p>}
        </div>
      </Link>
    </article>
  );
}

function PeopleList({ items, loading, error, onRetry, emptyTitle, emptyHint, onToggle }) {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return items ?? [];
    return (items ?? []).filter(
      (person) =>
        person.username.toLowerCase().includes(q) ||
        (person.bio && person.bio.toLowerCase().includes(q))
    );
  }, [items, filter]);

  if (error) return <ErrorMessage message={error} onRetry={onRetry} />;
  if (loading || !items) {
    return (
      <div className="py-12">
        <Spinner label="Loading list…" />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink/20 bg-ivory/75 px-6 py-14 text-center">
        <p className="font-serif text-2xl text-ink">{emptyTitle}</p>
        <p className="mt-2 text-sm text-ink-soft">{emptyHint}</p>
        <Button to="/explore" variant="secondary" className="mt-6">
          Explore curators
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="max-w-sm">
        <label htmlFor="follow-list-filter" className="sr-only">
          Filter people
        </label>
        <input
          id="follow-list-filter"
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by username or bio…"
          className="w-full rounded-lg border border-ink/20 bg-ivory/90 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/65 focus:border-antique-gold focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-sm text-ink-soft">No matching curators found.</p>
      ) : (
        <ul className="divide-y divide-ink/10 overflow-hidden rounded-2xl border border-ink/10 bg-ivory/92 shadow-xs">
          {filtered.map((person) => (
            <li key={person._id} className="flex items-center justify-between gap-4 px-5 py-4">
              <Link
                to={curatorPath(person.username)}
                className="flex min-w-0 items-center gap-3.5 hover:opacity-85"
              >
                <Avatar username={person.username} avatarUrl={person.avatarUrl} size="md" />
                <div className="min-w-0">
                  <p className="truncate font-serif text-lg text-ink">{person.username}</p>
                  {person.bio && (
                    <p className="truncate text-xs text-ink-soft">{person.bio}</p>
                  )}
                </div>
              </Link>
              <FollowButton
                username={person.username}
                isFollowing={person.isFollowing}
                onChange={(next) => onToggle(person._id, next)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function FeedPage() {
  useDocumentTitle('Activity Feed');
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab = rawTab === 'following' || rawTab === 'followers' ? rawTab : 'feed';
  const [activityType, setActivityType] = useState('all');
  const [refreshTick, setRefreshTick] = useState(0);

  const feed = useFetch(
    ({ signal }) => getActivityFeed({ type: activityType, limit: 40 }, { signal }),
    [activityType, refreshTick]
  );
  const following = useFetch(({ signal }) => getMyFollowing({ signal }), [refreshTick]);
  const followers = useFetch(({ signal }) => getMyFollowers({ signal }), [refreshTick]);

  const [localFollowingOverrides, setLocalFollowingOverrides] = useState({});
  const [localFollowerOverrides, setLocalFollowerOverrides] = useState({});

  const followingItems = useMemo(
    () =>
      (following.data?.items ?? []).map((p) =>
        p._id in localFollowingOverrides
          ? { ...p, isFollowing: localFollowingOverrides[p._id] }
          : p
      ),
    [following.data, localFollowingOverrides]
  );

  const followerItems = useMemo(
    () =>
      (followers.data?.items ?? []).map((p) =>
        p._id in localFollowerOverrides
          ? { ...p, isFollowing: localFollowerOverrides[p._id] }
          : p
      ),
    [followers.data, localFollowerOverrides]
  );

  function setTab(next) {
    setParams(next === 'feed' ? {} : { tab: next }, { replace: true });
  }

  function handleSuggestionFollow() {
    setLocalFollowingOverrides({});
    setLocalFollowerOverrides({});
    setRefreshTick((t) => t + 1);
  }

  const followingCount = following.data?.total ?? feed.data?.followingCount ?? 0;
  const followersCount = followers.data?.total ?? 0;
  const suggested = feed.data?.suggestedCurators ?? [];

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
      <header className="border-b border-ink/10 pb-6">
        <p className="text-xs font-medium tracking-[0.26em] text-antique-gold uppercase">
          Community
        </p>
        <h1 className="mt-2 font-serif text-4xl text-ink">Activity Feed</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">
          Follow curators to keep up with their new public exhibitions, collections, likes, and
          gallery notes.
        </p>

        <div role="tablist" aria-label="Feed sections" className="mt-6 flex flex-wrap gap-2">
          {[
            { id: 'feed', label: 'Activity' },
            { id: 'following', label: `Following (${followingCount})` },
            { id: 'followers', label: `Followers (${followersCount})` },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-antique-gold ${
                  active
                    ? 'bg-ink text-ivory'
                    : 'border border-ink/15 bg-ivory/80 text-ink-soft hover:border-ink/35 hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {tab === 'feed' && (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
          <div>
            <div className="mb-5 flex flex-wrap gap-2">
              {FEED_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActivityType(f.id)}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                    activityType === f.id
                      ? 'bg-sand text-ink ring-1 ring-ink/25'
                      : 'border border-ink/15 bg-ivory/70 text-ink-soft hover:text-ink'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {feed.error ? (
              <ErrorMessage message={feed.error} onRetry={feed.reload} />
            ) : feed.loading || !feed.data ? (
              <div className="py-12">
                <Spinner label="Loading your feed…" />
              </div>
            ) : feed.data.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-ink/20 bg-ivory/80 px-6 py-14 text-center">
                <p className="font-serif text-2xl text-ink">
                  {feed.data.followingCount === 0
                    ? 'Your feed is quiet for now'
                    : 'No recent activity in this view'}
                </p>
                <p className="mt-2 text-sm text-ink-soft">
                  {feed.data.followingCount === 0
                    ? 'Follow curators from the list beside this panel or explore exhibitions to start building your gallery feed.'
                    : 'Try switching to “All activity” or follow more curators.'}
                </p>
                <Button to="/explore" variant="secondary" className="mt-6">
                  Explore exhibitions
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {feed.data.items.map((item) => (
                  <ActivityCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>

          <aside className="rounded-2xl border border-ink/10 bg-ivory/90 p-5 shadow-xs backdrop-blur-xs">
            <h2 className="font-serif text-xl text-ink">Curators to follow</h2>
            <p className="mt-1 text-xs text-ink-soft">
              Active curators sharing public exhibitions.
            </p>
            {suggested.length === 0 ? (
              <p className="mt-4 text-sm text-ink-soft">
                You are already following the most active curators.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-ink/10">
                {suggested.map((person) => (
                  <li
                    key={person._id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <Link
                      to={curatorPath(person.username)}
                      className="flex min-w-0 items-center gap-2.5 hover:opacity-85"
                    >
                      <Avatar username={person.username} avatarUrl={person.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{person.username}</p>
                        <p className="text-xs text-ink-soft">
                          {pluralize(person.exhibitionsCount, 'exhibition')}
                        </p>
                      </div>
                    </Link>
                    <FollowButton
                      username={person.username}
                      isFollowing={person.isFollowing}
                      onChange={handleSuggestionFollow}
                    />
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      {tab === 'following' && (
        <div className="mt-8">
          <PeopleList
            items={following.data ? followingItems : null}
            loading={following.loading}
            error={following.error}
            onRetry={following.reload}
            emptyTitle="You are not following anyone yet"
            emptyHint="Visit any curator profile and click Follow to see their exhibitions and collections in your feed."
            onToggle={(id, next) =>
              setLocalFollowingOverrides((prev) => ({ ...prev, [id]: next }))
            }
          />
        </div>
      )}

      {tab === 'followers' && (
        <div className="mt-8">
          <PeopleList
            items={followers.data ? followerItems : null}
            loading={followers.loading}
            error={followers.error}
            onRetry={followers.reload}
            emptyTitle="No followers yet"
            emptyHint="Publish public exhibitions and collections so other art lovers can discover and follow your work."
            onToggle={(id, next) =>
              setLocalFollowerOverrides((prev) => ({ ...prev, [id]: next }))
            }
          />
        </div>
      )}
    </main>
  );
}
