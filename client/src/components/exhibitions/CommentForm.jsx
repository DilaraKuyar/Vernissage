// Form for a new comment (1-500 characters). Guests see a "Log in to comment" link instead.
// onSubmit(text) returns a promise; the text is cleared when it succeeds and the error is shown when it fails.
import { useId, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { getApiError } from '../../api/http.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';

const MAX_COMMENT_LENGTH = 500; // same limit as the server

// The text box shared by this form and CommentList's edit form
export function CommentTextarea({ id, value, onChange, label, srOnlyLabel = false, ...props }) {
  return (
    <>
      <label
        htmlFor={id}
        className={srOnlyLabel ? 'sr-only' : 'mb-1 block text-sm font-medium text-ink'}
      >
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_COMMENT_LENGTH}
        rows={3}
        className={
          'block w-full resize-y rounded-lg border border-ink/20 bg-cream px-3 py-2 text-base text-ink ' +
          'placeholder:text-ink-soft/60 focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass'
        }
        {...props}
      />
      <p className="mt-1 text-right text-xs text-ink-soft" aria-live="polite">
        {value.length}/{MAX_COMMENT_LENGTH}
      </p>
    </>
  );
}

export default function CommentForm({ loggedIn, onSubmit }) {
  const location = useLocation();
  const id = useId();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!loggedIn) {
    return (
      <p className="rounded-xl border border-ink/10 bg-cream-dark/50 px-4 py-3 text-sm text-ink-soft">
        <Link
          to="/login"
          state={{ from: location }}
          className="font-medium text-ink underline underline-offset-4 hover:text-brass"
        >
          Log in to comment
        </Link>{' '}
        and share what this exhibition made you think of.
      </p>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError('');
    try {
      await onSubmit(trimmed);
      setText('');
    } catch (err) {
      setError(getApiError(err, "Your comment couldn't be posted.").message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <CommentTextarea
        id={id}
        label="Add a comment"
        value={text}
        onChange={setText}
        placeholder="What stayed with you?"
      />
      <ErrorMessage message={error} />
      <div className="flex justify-end">
        <Button type="submit" loading={sending} disabled={!text.trim()}>
          Post comment
        </Button>
      </div>
    </form>
  );
}
