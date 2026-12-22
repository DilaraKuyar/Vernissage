// My exhibitions page (/me): tabbed view for my curated exhibitions (drafts + published) and
// exhibitions I have liked (/me?tab=liked).
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { apiAssetUrl } from '../api/collection.js';
import { deleteExhibition, getMyExhibitions } from '../api/exhibitions.js';
import { getApiError } from '../api/http.js';
import { getMyPublications } from '../api/publications.js';
import { getLikedExhibitions } from '../api/users.js';
import ExhibitionGrid from '../components/exhibitions/ExhibitionGrid.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Modal from '../components/ui/Modal.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatRelativeTime, pluralize } from '../utils/format.js';

function EmptyMine() {
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-14 text-center">
      <p className="font-serif text-2xl text-ink">You haven&apos;t curated an exhibition yet</p>
      <p className="mt-2 text-ink-soft">
        Pick artworks from The Met&apos;s collection and hang them in your own 3D room.
      </p>
      <Button to="/exhibitions/new" className="mt-6">
        New exhibition
      </Button>
    </div>
  );
}

function EmptyLiked() {
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-14 text-center">
      <p className="font-serif text-2xl text-ink">No liked exhibitions yet</p>
      <p className="mt-2 text-ink-soft">
        When you like an exhibition while exploring Vernissage, it will be saved right here.
      </p>
      <Button to="/explore" variant="secondary" className="mt-6">
        Explore exhibitions
      </Button>
    </div>
  );
}

export default function MyExhibitionsPage() {
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab = rawTab === 'liked' ? 'liked' : rawTab === 'publications' ? 'publications' : 'mine';
  useDocumentTitle(
    tab === 'liked'
      ? 'Liked exhibitions'
      : tab === 'publications'
        ? 'My publications'
        : 'My exhibitions'
  );

  const mine = useFetch(({ signal }) => getMyExhibitions({ signal }), []);
  const liked = useFetch(({ signal }) => getLikedExhibitions({ signal }), []);
  const pubs = useFetch(({ signal }) => getMyPublications({ signal }), []);
  const [removedIds, setRemovedIds] = useState(() => new Set());

  // The exhibition waiting for "Delete" to be confirmed, and that request's state
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const exhibitions = mine.data
    ? mine.data.filter((exhibition) => !removedIds.has(exhibition._id))
    : null;
  const drafts = exhibitions?.filter((exhibition) => exhibition.status === 'draft').length ?? 0;
  const published = (exhibitions?.length ?? 0) - drafts;

  function selectTab(nextTab) {
    setParams(nextTab === 'mine' ? {} : { tab: nextTab }, { replace: true });
  }

  function askToDelete(exhibition) {
    setDeleteError('');
    setToDelete(exhibition);
  }

  function closeDialog() {
    if (!deleting) setToDelete(null);
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteExhibition(toDelete._id);
      setRemovedIds((old) => new Set(old).add(toDelete._id));
      setToDelete(null);
    } catch (err) {
      setDeleteError(getApiError(err, "The exhibition couldn't be deleted.").message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-4">
            <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
              Personal Archive
            </p>
            <span
              aria-hidden="true"
              className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent"
            />
          </div>
          <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
            {tab === 'liked'
              ? 'Liked exhibitions'
              : tab === 'publications'
                ? 'Editorial publications'
                : 'My exhibitions'}
          </h1>
          <p className="mt-2 min-h-6 text-ink-soft" role="status">
            {tab === 'mine'
              ? exhibitions?.length > 0 &&
                `${pluralize(drafts, 'draft')} · ${pluralize(published, 'published', 'published')}`
              : tab === 'publications'
                ? pubs.data?.length > 0 && pluralize(pubs.data.length, 'publication')
                : liked.data?.length > 0 && pluralize(liked.data.length, 'saved exhibition')}
          </p>
        </div>
        <Button to="/exhibitions/new">New exhibition</Button>
      </div>

      {/* Tab switcher */}
      <div
        role="tablist"
        aria-label="Exhibition collections"
        className="mt-6 inline-flex rounded-full border border-ink/15 bg-cream-dark/55 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'mine'}
          onClick={() => selectTab('mine')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            tab === 'mine' ? 'bg-ink text-cream shadow-sm' : 'text-ink-soft hover:text-ink'
          }`}
        >
          My Exhibitions{exhibitions ? ` (${exhibitions.length})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'publications'}
          onClick={() => selectTab('publications')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            tab === 'publications' ? 'bg-ink text-cream shadow-sm' : 'text-ink-soft hover:text-ink'
          }`}
        >
          Publications{pubs.data ? ` (${pubs.data.length})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'liked'}
          onClick={() => selectTab('liked')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            tab === 'liked' ? 'bg-ink text-cream shadow-sm' : 'text-ink-soft hover:text-ink'
          }`}
        >
          Liked Exhibitions{liked.data ? ` (${liked.data.length})` : ''}
        </button>
      </div>

      {tab === 'mine' ? (
        <ExhibitionGrid
          className="mt-8"
          exhibitions={exhibitions}
          loading={mine.loading}
          error={mine.error}
          onRetry={mine.reload}
          skeletonCount={3}
          showStatus
          empty={<EmptyMine />}
          renderActions={(exhibition) => (
            <div className="flex flex-wrap items-center gap-2">
              <Button to={`/exhibitions/${exhibition._id}`} variant="secondary" size="sm">
                View
              </Button>
              <Button to={`/exhibitions/${exhibition._id}/edit`} variant="secondary" size="sm">
                Edit
              </Button>
              <Button to={`/exhibitions/${exhibition._id}/publish`} variant="ghost" size="sm">
                Create Publication
              </Button>
              <Button variant="dangerGhost" size="sm" onClick={() => askToDelete(exhibition)}>
                Delete
              </Button>
              <span className="ml-auto text-xs text-ink-soft">
                Updated {formatRelativeTime(exhibition.updatedAt)}
              </span>
            </div>
          )}
        />
      ) : tab === 'publications' ? (
        <div className="mt-8">
          {pubs.error ? (
            <ErrorMessage message={pubs.error} onRetry={pubs.reload} />
          ) : pubs.loading || !pubs.data ? (
            <Spinner label="Loading your publications…" />
          ) : pubs.data.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-14 text-center">
              <p className="font-serif text-2xl text-ink">No publications yet</p>
              <p className="mt-2 text-ink-soft">
                Open any of your exhibitions and select “Create Publication” to design a magazine or
                exhibition catalogue.
              </p>
              <Button variant="secondary" className="mt-6" onClick={() => selectTab('mine')}>
                View my exhibitions
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {pubs.data.map((pub) => (
                <article
                  key={pub._id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-ink/12 bg-ivory/92 shadow-sm transition-all hover:-translate-y-1 hover:border-antique-gold/55"
                >
                  <Link to={`/studio/${pub._id}`} className="block aspect-3/4 overflow-hidden bg-sand">
                    {pub.coverImageUrl ? (
                      <img
                        src={apiAssetUrl(pub.coverImageUrl)}
                        alt={pub.title}
                        className="size-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center font-serif text-3xl text-antique-gold">
                        {pub.title.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-soft">
                      <span className="uppercase tracking-[0.16em]">{pub.issueNumber}</span>
                      <span className="rounded-full border border-ink/15 px-2 py-0.5 text-[10px]">
                        {pub.status === 'published' ? 'Published' : 'Draft'} · {pub.visibility}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-serif text-xl text-ink">{pub.title}</h2>
                    <p className="mt-1 text-xs text-ink-soft">
                      {pluralize(pub.pageCount || 0, 'page')} · Updated{' '}
                      {formatRelativeTime(pub.updatedAt)}
                    </p>
                    <div className="mt-auto flex flex-wrap gap-2 border-t border-ink/10 pt-3">
                      <Button size="sm" to={`/studio/${pub._id}`}>
                        Edit in Studio
                      </Button>
                      <Button size="sm" variant="secondary" to={`/publications/${pub._id}`}>
                        Flipbook
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <ExhibitionGrid
          className="mt-8"
          exhibitions={liked.data ?? null}
          loading={liked.loading}
          error={liked.error}
          onRetry={liked.reload}
          skeletonCount={3}
          empty={<EmptyLiked />}
        />
      )}

      <Modal open={Boolean(toDelete)} onClose={closeDialog} title="Delete this exhibition?">
        <p className="text-ink-soft">
          “<span className="font-medium text-ink">{toDelete?.title}</span>” will be deleted with its
          likes, comments and reactions. This cannot be undone.
        </p>
        <ErrorMessage message={deleteError} className="mt-4" />
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={closeDialog} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete} loading={deleting}>
            Delete exhibition
          </Button>
        </div>
      </Modal>
    </main>
  );
}
