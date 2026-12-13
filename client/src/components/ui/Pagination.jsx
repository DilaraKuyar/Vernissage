// Page buttons for lists: Previous, page numbers (with "…" for long lists) and Next.
// Fits the server's paginated answers { items, total, page, limit }.

// Which page numbers to show, for example [1, '…', 4, 5, 6, '…', 12]
function pageList(page, totalPages) {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);

  const result = [];
  for (const p of sorted) {
    const previous = result[result.length - 1];
    if (typeof previous === 'number' && p - previous === 2) result.push(previous + 1);
    else if (typeof previous === 'number' && p - previous > 2) result.push('…');
    result.push(p);
  }
  return result;
}

const BASE =
  'inline-flex min-w-9 items-center justify-center rounded-full px-3 py-1.5 text-sm transition-colors ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass ' +
  'disabled:cursor-not-allowed disabled:opacity-40';

export default function Pagination({ page, total, limit, onPageChange, className = '' }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-center gap-1 ${className}`}
    >
      <button
        type="button"
        className={`${BASE} text-ink hover:bg-cream-dark`}
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        ← Previous
      </button>

      {pageList(page, totalPages).map((p, index) =>
        p === '…' ? (
          <span key={`gap-${index}`} className="px-1 text-ink-soft" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-label={`Page ${p}`}
            aria-current={p === page ? 'page' : undefined}
            className={`${BASE} ${p === page ? 'bg-ink text-cream' : 'text-ink hover:bg-cream-dark'}`}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        )
      )}

      <button
        type="button"
        className={`${BASE} text-ink hover:bg-cream-dark`}
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next →
      </button>
    </nav>
  );
}
