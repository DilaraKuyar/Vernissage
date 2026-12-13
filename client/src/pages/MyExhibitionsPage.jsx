// My exhibitions page (/me): my drafts and published exhibitions with View, Edit and Delete (after a confirm).
import { useState } from 'react';
import { deleteExhibition, getMyExhibitions } from '../api/exhibitions.js';
import { getApiError } from '../api/http.js';
import ExhibitionGrid from '../components/exhibitions/ExhibitionGrid.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { formatRelativeTime, pluralize } from '../utils/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-14 text-center">
      <p className="font-serif text-2xl text-ink">You haven't curated an exhibition yet</p>
      <p className="mt-2 text-ink-soft">
        Pick artworks from The Met's collection and hang them in your own 3D room.
      </p>
      <Button to="/exhibitions/new" className="mt-6">
        New exhibition
      </Button>
    </div>
  );
}

export default function MyExhibitionsPage() {
  useDocumentTitle('My exhibitions');
  const { data, loading, error, reload } = useFetch(({ signal }) => getMyExhibitions({ signal }));
  const [removedIds, setRemovedIds] = useState(() => new Set());

  // The exhibition waiting for "Delete" to be confirmed, and that request's state
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const exhibitions = data ? data.filter((exhibition) => !removedIds.has(exhibition._id)) : null;
  const drafts = exhibitions?.filter((exhibition) => exhibition.status === 'draft').length ?? 0;
  const published = (exhibitions?.length ?? 0) - drafts;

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
          <h1 className="font-serif text-4xl text-ink">My exhibitions</h1>
          <p className="mt-2 min-h-6 text-ink-soft" role="status">
            {exhibitions?.length > 0 &&
              `${pluralize(drafts, 'draft')} · ${pluralize(published, 'published', 'published')}`}
          </p>
        </div>
        <Button to="/exhibitions/new">New exhibition</Button>
      </div>

      <ExhibitionGrid
        className="mt-8"
        exhibitions={exhibitions}
        loading={loading}
        error={error}
        onRetry={reload}
        skeletonCount={3}
        showStatus
        empty={<EmptyState />}
        renderActions={(exhibition) => (
          <div className="flex flex-wrap items-center gap-2">
            <Button to={`/exhibitions/${exhibition._id}`} variant="secondary" size="sm">
              View
            </Button>
            <Button to={`/exhibitions/${exhibition._id}/edit`} variant="secondary" size="sm">
              Edit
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
