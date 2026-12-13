// List of comments: author, date and "edited". The author can edit and delete a comment, an admin can delete
// any comment; deleting asks first in a dialog. onEdit(id, text) and onDelete(id) return promises.
import { useId, useState } from 'react';
import { getApiError } from '../../api/http.js';
import { formatDateTime, formatRelativeTime } from '../../utils/format.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Modal from '../ui/Modal.jsx';
import { CommentTextarea } from './CommentForm.jsx';

function EditForm({ comment, onSave, onCancel }) {
  const id = useId();
  const [text, setText] = useState(comment.text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [textError, setTextError] = useState(''); // the server's message about the text itself

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    if (trimmed === comment.text) {
      onCancel();
      return;
    }
    setSaving(true);
    setError('');
    setTextError('');
    try {
      await onSave(trimmed);
    } catch (err) {
      const apiError = getApiError(err, "Your changes couldn't be saved.");
      if (apiError.fieldErrors.text) setTextError(apiError.fieldErrors.text);
      else setError(apiError.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-2">
      <CommentTextarea
        id={id}
        label="Edit your comment"
        srOnlyLabel
        value={text}
        onChange={(value) => {
          setText(value);
          setTextError('');
        }}
        error={textError}
        autoFocus
        onKeyDown={(e) => e.key === 'Escape' && !saving && onCancel()}
      />
      <ErrorMessage message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={saving} disabled={!text.trim()}>
          Save
        </Button>
      </div>
    </form>
  );
}

export default function CommentList({ comments, currentUser, onEdit, onDelete }) {
  const [editingId, setEditingId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const isAdmin = currentUser?.role === 'admin';

  function closeDialog() {
    if (deleting) return;
    setToDelete(null);
    setDeleteError('');
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await onDelete(toDelete._id);
      setToDelete(null);
    } catch (err) {
      setDeleteError(getApiError(err, "The comment couldn't be deleted.").message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <ul className="divide-y divide-ink/10">
        {comments.map((comment) => {
          const isAuthor = Boolean(currentUser) && comment.author?._id === currentUser._id;
          const editing = editingId === comment._id;
          return (
            <li key={comment._id} className="py-4">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                <span className="font-medium text-ink">
                  {comment.author?.username ?? 'Deleted user'}
                </span>
                <time
                  dateTime={comment.createdAt}
                  title={formatDateTime(comment.createdAt)}
                  className="text-ink-soft"
                >
                  {formatRelativeTime(comment.createdAt)}
                </time>
                {comment.edited && (
                  <span
                    className="text-xs text-ink-soft italic"
                    title={formatDateTime(comment.updatedAt)}
                  >
                    edited
                  </span>
                )}
              </div>

              {editing ? (
                <EditForm
                  comment={comment}
                  onCancel={() => setEditingId(null)}
                  onSave={async (text) => {
                    await onEdit(comment._id, text);
                    setEditingId(null);
                  }}
                />
              ) : (
                <>
                  <p className="mt-1 text-ink break-words whitespace-pre-line">{comment.text}</p>
                  {(isAuthor || isAdmin) && (
                    <div className="mt-2 flex gap-1">
                      {isAuthor && (
                        <Button variant="ghost" size="sm" onClick={() => setEditingId(comment._id)}>
                          Edit
                        </Button>
                      )}
                      <Button variant="dangerGhost" size="sm" onClick={() => setToDelete(comment)}>
                        Delete
                      </Button>
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>

      <Modal open={Boolean(toDelete)} onClose={closeDialog} title="Delete this comment?">
        <p className="text-sm text-ink-soft">This cannot be undone.</p>
        {toDelete && (
          <blockquote className="mt-3 line-clamp-3 border-l-2 border-ink/20 pl-3 text-sm text-ink italic">
            {toDelete.text}
          </blockquote>
        )}
        <ErrorMessage message={deleteError} className="mt-4" />
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={closeDialog} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete} loading={deleting}>
            Delete comment
          </Button>
        </div>
      </Modal>
    </>
  );
}
