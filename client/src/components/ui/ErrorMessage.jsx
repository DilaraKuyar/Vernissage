// Error box with a message and, when onRetry is given, a "Try again" button.
import Button from './Button.jsx';

export default function ErrorMessage({ message, onRetry, className = '' }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex flex-col items-start gap-3 rounded-xl border border-red-700/30 bg-red-700/5 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0">
          Try again
        </Button>
      )}
    </div>
  );
}
