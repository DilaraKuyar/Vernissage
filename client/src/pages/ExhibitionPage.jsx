// Exhibition page (/exhibitions/:id): title, curator, likes and views, then the 3D room or the list view,
// the curator's text and the comments. Drafts are shown only to their owner and admins (others get 404).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { addView, reactToItem, toggleLike } from '../api/exhibitions.js';
import { getApiError } from '../api/http.js';
import CommentForm from '../components/exhibitions/CommentForm.jsx';
import CommentList from '../components/exhibitions/CommentList.jsx';
import ExhibitionAccessPanel from '../components/exhibitions/ExhibitionAccessPanel.jsx';
import ExhibitionNotFound from '../components/exhibitions/ExhibitionNotFound.jsx';
import LikeButton from '../components/exhibitions/LikeButton.jsx';
import ListView from '../components/exhibitions/ListView.jsx';
import { GalleryScene, useCanRender3D } from '../components/gallery3d/index.js';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useComments } from '../hooks/useComments.js';
import { useExhibition } from '../hooks/useExhibition.js';
import { formatDate, formatNumber, pluralize } from '../utils/format.js';
import { curatorPath } from '../utils/paths.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

function PageSkeleton() {
  return (
    <div className="animate-pulse" aria-busy="true">
      <span className="sr-only" role="status">
        Loading the exhibition…
      </span>
      <div className="h-3 w-24 rounded bg-cream-dark" />
      <div className="mt-4 h-10 w-3/4 max-w-xl rounded bg-cream-dark" />
      <div className="mt-3 h-4 w-64 max-w-full rounded bg-cream-dark" />
      <div className="mt-8 h-[60vh] rounded-xl bg-cream-dark" />
    </div>
  );
}

function CommentsSkeleton() {
  return (
    <ul className="animate-pulse divide-y divide-ink/10" aria-hidden="true">
      {[0, 1].map((i) => (
        <li key={i} className="space-y-2 py-4">
          <div className="h-3 w-32 rounded bg-cream-dark" />
          <div className="h-3 w-full rounded bg-cream-dark" />
          <div className="h-3 w-2/3 rounded bg-cream-dark" />
        </li>
      ))}
    </ul>
  );
}

function Comments({ exhibitionId, enabled, user, invite }) {
  const {
    comments,
    total,
    loading,
    error,
    reload,
    hasMore,
    loadMore,
    loadingMore,
    moreError,
    add,
    edit,
    remove,
  } = useComments(exhibitionId, enabled, invite);

  let list;
  if (error) list = <ErrorMessage message={error} onRetry={reload} />;
  else if (loading) list = <CommentsSkeleton />;
  else if (comments.length === 0) {
    list = (
      <p className="py-4 text-sm text-ink-soft">
        No comments yet. Be the first to share a thought.
      </p>
    );
  } else {
    list = <CommentList comments={comments} currentUser={user} onEdit={edit} onDelete={remove} />;
  }

  return (
    <section aria-labelledby="comments-title" className="mx-auto mt-14 max-w-3xl">
      <h2 id="comments-title" className="font-serif text-2xl text-ink">
        Comments
        {total > 0 && <span className="text-lg text-ink-soft"> ({formatNumber(total)})</span>}
      </h2>
      <div className="mt-4">
        <CommentForm loggedIn={Boolean(user)} onSubmit={add} />
      </div>
      <div className="mt-4">{list}</div>
      {hasMore && !loading && !error && (
        <div className="mt-4 flex flex-col items-center gap-3">
          <ErrorMessage message={moreError} className="w-full" />
          <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
            Load more comments
          </Button>
        </div>
      )}
    </section>
  );
}

function ExhibitionDetail({ id, invite }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const canRender3D = useCanRender3D();
  const { exhibition, loading, error, notFound, reload, refresh, update } = useExhibition(
    id,
    invite
  );
  useDocumentTitle(notFound ? 'Exhibition not found' : (exhibition?.title ?? 'Exhibition'));
  const [chosenView, setChosenView] = useState(null); // null: 3D or list depending on the device
  const [likePending, setLikePending] = useState(false);
  const [likeError, setLikeError] = useState('');
  const [accessOpen, setAccessOpen] = useState(false);
  const roomRef = useRef(null);
  const scrollToRoom = useRef(false);

  const isPublished = exhibition?.status === 'published';
  const view = chosenView ?? (canRender3D ? '3d' : 'list');

  // One view per opening of the page. React's StrictMode runs effects twice in development; the ref
  // survives that, so the second run doesn't send another POST.
  const viewSent = useRef(false);
  useEffect(() => {
    if (!isPublished || viewSent.current) return;
    viewSent.current = true;
    addView(id, { invite })
      .then(({ viewsCount }) => update({ viewsCount }))
      .catch(() => {}); // a view that wasn't counted is not worth an error message
  }, [id, invite, isPublished, update]);

  // After "Open in 3D" on a phone, bring the room under the navbar so it fills the screen
  useEffect(() => {
    if (view !== '3d' || !scrollToRoom.current) return;
    scrollToRoom.current = false;
    roomRef.current?.scrollIntoView({ block: 'start' });
  }, [view]);

  // GalleryScene expects { counts, myReaction }. The exhibition on screen gets the new numbers too, so
  // switching to the list and back to 3D still shows this visitor's reaction.
  const handleReact = useCallback(
    async (itemKey, type) => {
      const result = await reactToItem(id, itemKey, type, { invite });
      update((old) => ({
        ...old,
        items: old.items.map((item) =>
          item.artwork.itemKey === itemKey
            ? { ...item, reactions: result.counts, myReaction: result.myReaction }
            : item
        ),
      }));
      return result;
    },
    [id, invite, update]
  );

  async function handleLike() {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setLikePending(true);
    setLikeError('');
    try {
      const { liked, likesCount } = await toggleLike(id, { invite });
      update({ likedByMe: liked, likesCount });
    } catch (err) {
      setLikeError(getApiError(err, "Your like couldn't be saved.").message);
    } finally {
      setLikePending(false);
    }
  }

  function open3D() {
    scrollToRoom.current = true;
    setChosenView('3d');
  }

  if (notFound) return <ExhibitionNotFound />;
  if (error && !exhibition) {
    return (
      <div className="py-12">
        <ErrorMessage message={error} onRetry={reload} />
      </div>
    );
  }
  if (loading || !exhibition) return <PageSkeleton />;

  const {
    title,
    description,
    owner,
    publishedAt,
    viewsCount,
    likesCount,
    likedByMe,
    canEdit,
    visibility = 'public',
    inviteToken = null,
    invitedUsers = [],
  } = exhibition;

  const visibilityLabel =
    visibility === 'private' ? 'Private' : visibility === 'unlisted' ? 'Unlisted' : null;

  return (
    <>
      {!isPublished && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-brass/40 bg-brass/10 px-4 py-3 text-sm text-ink"
        >
          <strong className="font-semibold">Draft.</strong> Only the curator and admins can see this
          exhibition. Likes and views start once it is published.
        </div>
      )}

      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs tracking-[0.3em] text-ink-soft uppercase">Exhibition</p>
            {visibilityLabel && (
              <span className="rounded-full border border-ink/20 bg-sand/60 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-ink">
                {visibilityLabel}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-serif text-3xl leading-tight break-words text-ink sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm text-ink-soft">
            Curated by{' '}
            {owner?.username ? (
              <Link
                to={curatorPath(owner.username)}
                className="font-medium text-ink underline decoration-brass/60 underline-offset-2 hover:decoration-brass"
              >
                {owner.username}
              </Link>
            ) : (
              <span className="font-medium text-ink">a former member</span>
            )}
            <span aria-hidden="true"> · </span>
            {isPublished ? (
              <>
                Published <time dateTime={publishedAt}>{formatDate(publishedAt)}</time>
              </>
            ) : (
              'Not published yet'
            )}
            <span aria-hidden="true"> · </span>
            {pluralize(viewsCount, 'view')}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <LikeButton
            liked={likedByMe}
            count={likesCount}
            onClick={handleLike}
            pending={likePending}
            disabledReason={isPublished ? undefined : "Drafts can't be liked"}
          />
          {canEdit && visibility !== 'public' && (
            <Button variant="secondary" onClick={() => setAccessOpen(true)}>
              Share &amp; Access
            </Button>
          )}
          {canEdit && (
            <Button variant="secondary" to={`/exhibitions/${id}/publish`}>
              Create Publication
            </Button>
          )}
          {canEdit && (
            <Button variant="secondary" to={`/exhibitions/${id}/edit`}>
              Edit exhibition
            </Button>
          )}
        </div>
      </header>
      <ErrorMessage message={likeError} className="mt-4" />

      <section aria-label="Artworks" className="mt-8">
        {view === '3d' ? (
          <>
            <div className="mb-3 flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setChosenView('list')}>
                List view
              </Button>
            </div>
            {/* The screen below the navbar (h-16 = 4rem) on every width, so the info panel fits its reactions. */}
            <div
              ref={roomRef}
              className="-mx-4 h-[calc(100dvh-4rem)] scroll-mt-16 overflow-hidden md:mx-0 md:rounded-xl"
            >
              <GalleryScene
                exhibition={exhibition}
                onExit={() => setChosenView('list')}
                onReact={handleReact}
                onRefresh={refresh}
              />
            </div>
          </>
        ) : (
          <ListView exhibition={exhibition} onOpen3D={open3D} />
        )}
      </section>

      {description && (
        <section aria-labelledby="curator-title" className="mx-auto mt-14 max-w-3xl">
          <h2 id="curator-title" className="font-serif text-2xl text-ink">
            From the curator
          </h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-ink">{description}</p>
        </section>
      )}

      <Comments exhibitionId={id} enabled user={user} invite={invite} />

      {canEdit && visibility !== 'public' && (
        <Modal
          open={accessOpen}
          onClose={() => setAccessOpen(false)}
          title="Share & Access"
        >
          <ExhibitionAccessPanel
            compact
            exhibitionId={id}
            visibility={visibility}
            status={exhibition.status}
            title={title}
            inviteToken={inviteToken}
            invitedUsers={invitedUsers}
            onInviteTokenChange={(nextToken) => update({ inviteToken: nextToken })}
            onInvitedUsersChange={(nextUsers) => update({ invitedUsers: nextUsers })}
          />
        </Modal>
      )}
    </>
  );
}

export default function ExhibitionPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const invite = searchParams.get('invite') || undefined;
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      {/* A new id or invite token starts fresh: view choice, counted view and comments */}
      <ExhibitionDetail key={`${id}:${invite ?? ''}`} id={id} invite={invite} />
    </main>
  );
}
