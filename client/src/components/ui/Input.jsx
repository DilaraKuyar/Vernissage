// Text field with a label, an optional hint and a field error shown under it.
import { useId } from 'react';

export default function Input({ label, error, hint, id, className = '', ...props }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={
          'block w-full rounded-lg border bg-cream px-3 py-2 text-base text-ink placeholder:text-ink-soft/60 ' +
          'focus:outline-2 focus:outline-offset-0 ' +
          (error
            ? 'border-red-700 focus:outline-red-700'
            : 'border-ink/20 focus:border-brass focus:outline-brass')
        }
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
