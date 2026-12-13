// Small spinning circle that shows something is loading; the label is read by screen readers.
const SIZES = {
  sm: 'size-4 border-2',
  md: 'size-6 border-2',
  lg: 'size-10 border-[3px]',
};

export default function Spinner({ size = 'md', label = 'Loading…', className = '' }) {
  const circle = (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full border-current border-t-transparent ${SIZES[size]}`}
    />
  );

  // Without a label (for example inside a button) it is only decoration
  if (!label) return <span className={`inline-flex ${className}`}>{circle}</span>;

  return (
    <span role="status" className={`inline-flex items-center gap-2 text-ink-soft ${className}`}>
      {circle}
      <span className="sr-only">{label}</span>
    </span>
  );
}
