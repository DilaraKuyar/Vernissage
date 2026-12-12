// Button in five styles (see VARIANTS) with a loading state; with "to" it is a link.
import { Link } from 'react-router';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary: 'bg-ink text-cream hover:bg-ink-soft',
  secondary: 'border border-ink/25 bg-transparent text-ink hover:border-ink/50 hover:bg-cream-dark',
  ghost: 'bg-transparent text-ink-soft hover:bg-cream-dark hover:text-ink',
  // For actions that destroy something, such as deleting an exhibition (same red as error texts)
  danger: 'bg-red-700 text-cream hover:bg-red-800',
  dangerGhost: 'bg-transparent text-red-700 hover:bg-red-700/10 hover:text-red-800',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-3 text-base',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  to,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const classes =
    'inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass ' +
    'disabled:cursor-not-allowed disabled:opacity-50 ' +
    `${VARIANTS[variant]} ${SIZES[size]} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner size="sm" label={null} />}
      {children}
    </button>
  );
}
