// Form for a new comment (1-500 characters). Guests see a "Log in to comment" link instead.
// onSubmit(text) returns a promise; the text is cleared when it succeeds and the error is shown when it fails.
import { useId, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { getApiError } from '../../api/http.js';
import Button from '../ui/Button.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';

const MAX_COMMENT_LENGTH = 500; // same limit as the server

// The text box shared by this form and CommentList's edit form. error: the server's message for the
// text itself (for example "A comment can have at most 500 characters."), shown under the box.
export function CommentTextarea({
  id,
  value,
  onChange,
  label,
  srOnlyLabel = false,
  error = '',
  ...props
}) {
  const errorId = `${id}-error`;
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
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={
          'block w-full resize-y rounded-lg border bg-cream px-3 py-2 text-base text-ink ' +
          'placeholder:text-ink-soft/60 focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass ' +
          (error ? 'border-red-700' : 'border-ink/20')
        }
        {...props}
      />
      <div className="mt-1 flex items-start justify-between gap-3">
        {error ? (
          <p id={errorId} className="text-sm text-red-700">
            {error}
          </p>
        ) : (
          <span />
        )}
        <p className="shrink-0 text-xs text-ink-soft" aria-live="polite">
          {value.length}/{MAX_COMMENT_LENGTH}
        </p>
      </div>
    </>
  );
}

export default function CommentForm({ loggedIn, onSubmit }) {
  const location = useLocation();
  const id = useId();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [textError, setTextError] = useState(''); // the server's message about the text itself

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
    setTextError('');
    try {
      await onSubmit(trimmed);
      setText('');
    } catch (err) {
      const apiError = getApiError(err, "Your comment couldn't be posted.");
      if (apiError.fieldErrors.text) setTextError(apiError.fieldErrors.text);
      else setError(apiError.message);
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
        onChange={(value) => {
          setText(value);
          setTextError('');
        }}
        error={textError}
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
