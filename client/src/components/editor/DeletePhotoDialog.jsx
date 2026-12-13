// Asks before a PhotoStudio artwork is deleted and says what it changes first: the exhibitions it hangs in,
// and which published ones go back to draft because fewer artworks than the publish rule asks would be left.
import { pluralize } from '../../utils/format.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Modal from '../ui/Modal.jsx';
import Spinner from '../ui/Spinner.jsx';

function UsageList({ usage }) {
  const { exhibitions, minItemsToPublish } = usage;
  if (exhibitions.length === 0) {
    return <p className="mt-3 text-ink-soft">It does not hang in any exhibition.</p>;
  }
  const toDraft = exhibitions.filter((e) => e.becomesDraft);
  return (
    <>
      <p className="mt-3 text-ink-soft">
        It hangs in {pluralize(exhibitions.length, 'exhibition')} and will be taken off its walls:
      </p>
      <ul className="mt-2 space-y-1.5">
        {exhibitions.map((e) => (
          <li key={e.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-medium text-ink">{e.title}</span>
            <span className="text-ink-soft">
              {e.status === 'published' ? 'published' : 'draft'} ·{' '}
              {pluralize(e.artworksLeft, 'artwork')} left
            </span>
            {e.becomesDraft && (
              <span className="rounded-full bg-brass/20 px-2 py-0.5 text-xs text-ink">
                goes back to draft
              </span>
            )}
          </li>
        ))}
      </ul>
      {toDraft.length > 0 && (
        <p className="mt-4 rounded-lg border border-brass/50 bg-brass/10 p-3 text-sm text-ink">
          {toDraft.length === 1
            ? `“${toDraft[0].title}” will no longer be published`
            : `${toDraft.length} exhibitions will no longer be published`}
          : a published exhibition needs at least {minItemsToPublish} artworks. Add more and publish
          again later.
        </p>
      )}
    </>
  );
}

// artwork: the photo to delete (null = closed). usage: { loading, error, data } from GET /usage.
export default function DeletePhotoDialog({
  artwork,
  usage,
  onRetryUsage,
  deleting,
  error,
  onCancel,
  onConfirm,
}) {
  return (
    <Modal open={Boolean(artwork)} onClose={onCancel} title="Delete this photo?">
      <p className="text-ink-soft">
        “<span className="font-medium text-ink">{artwork?.title}</span>” will be deleted together
        with its reactions. This cannot be undone.
      </p>
      {usage.loading && (
        <div className="mt-3">
          <Spinner label="Checking where it hangs…" />
        </div>
      )}
      {usage.error && (
        <ErrorMessage
          message={`Could not check where it hangs. ${usage.error}`}
          onRetry={onRetryUsage}
          className="mt-3"
        />
      )}
      {usage.data && <UsageList usage={usage.data} />}
      <ErrorMessage message={error} className="mt-4" />
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={deleting}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={deleting} disabled={usage.loading}>
          Delete photo
        </Button>
      </div>
    </Modal>
  );
}
