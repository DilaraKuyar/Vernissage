// Explore page (/explore): published exhibitions with search, sorting and pages.
// All three live in the URL (?q=&sort=&page=), so the back button, reloads and shared links work.
import { useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router';
import { listExhibitions } from '../api/exhibitions.js';
import ExhibitionGrid from '../components/exhibitions/ExhibitionGrid.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { useFetch } from '../hooks/useFetch.js';
import { pluralize } from '../utils/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const PAGE_SIZE = 12;
const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Most liked' },
];

// Reads ?q=&sort=&page= and replaces values the server would refuse with the defaults
function readParams(params) {
  const q = (params.get('q') ?? '').trim().slice(0, 100);
  const sort = SORTS.some((s) => s.value === params.get('sort')) ? params.get('sort') : 'newest';
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1);
  return { q, sort, page };
}

function EmptyState({ title, text, action }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-14 text-center">
      <p className="font-serif text-2xl text-ink">{title}</p>
      {text && <p className="mt-2 text-ink-soft">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export default function ExplorePage() {
  useDocumentTitle('Explore exhibitions');
  const [params, setParams] = useSearchParams();
  const { q, sort, page } = readParams(params);
  const sortId = useId();

  // Changes some values in the URL; default values are left out so the address stays short
  function updateParams(changes, options) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value === '' || value === null || value === undefined) next.delete(key);
        else next.set(key, String(value));
      }
      return next;
    }, options);
  }

  // The search box has its own text, so typing feels instant; the URL follows 300 ms later
  const [text, setText] = useState(q);
  const debouncedText = useDebounce(text, 300);

  // The URL changed without typing (back button, a link): show its search text in the box
  const [shownQ, setShownQ] = useState(q);
  if (q !== shownQ) {
    setShownQ(q);
    if (q !== text.trim()) setText(q);
  }

  useEffect(() => {
    // Only when the box has been still for 300 ms (not right after it was set from the URL)
    if (debouncedText !== text) return;
    const next = debouncedText.trim();
    if (next !== q) search(next);
    // Runs only when the waited text changes; q and text are read from the same render
  }, [debouncedText]);

  // A search starts on page 1. Starting one adds a history entry (back returns to the list as it
  // was); changing the words of a search replaces it, so there is no entry for every typing pause.
  function search(next) {
    updateParams({ q: next, page: null }, { replace: q !== '' });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const next = text.trim();
    if (next !== q) search(next);
  }

  function clearSearch() {
    setText('');
    updateParams({ q: null, page: null });
  }

  function changePage(nextPage) {
    updateParams({ page: nextPage > 1 ? nextPage : null });
    window.scrollTo(0, 0);
  }

  const { data, loading, error, reload } = useFetch(
    ({ signal }) =>
      listExhibitions({ q: q || undefined, sort, page, limit: PAGE_SIZE }, { signal }),
    [q, sort, page]
  );

  const total = data?.total ?? 0;
  const items = data?.items ?? null;

  let empty;
  if (total > 0) {
    // For example ?page=9 when there are only 2 pages
    empty = (
      <EmptyState
        title={`There is nothing on page ${page}`}
        action={<Button onClick={() => changePage(1)}>Go to the first page</Button>}
      />
    );
  } else if (q) {
    empty = (
      <EmptyState
        title={`No exhibitions match “${q}”`}
        text="Try other words, or look at all exhibitions."
        action={
          <Button variant="secondary" onClick={clearSearch}>
            Clear search
          </Button>
        }
      />
    );
  } else {
    empty = (
      <EmptyState
        title="No exhibitions yet"
        text="Nobody has published an exhibition so far."
        action={<Button to="/exhibitions/new">Curate the first one</Button>}
      />
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <header className="mb-8">
        <div className="flex items-center gap-4">
          <p className="text-xs font-medium tracking-[0.26em] text-ink-soft uppercase">Gallery</p>
          <span
            aria-hidden="true"
            className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent sm:w-28"
          />
        </div>
        <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
          Explore exhibitions
        </h1>
        <p className="mt-2.5 text-ink-soft">Walk through rooms curated by other visitors.</p>
      </header>

      <div className="flex flex-col gap-4 rounded-2xl border border-ink/10 bg-ivory/82 p-4 shadow-sm shadow-ink/5 backdrop-blur-md sm:flex-row sm:items-end">
        <form role="search" onSubmit={handleSubmit} className="flex-1">
          <Input
            label="Search"
            type="search"
            placeholder="Search by title or description…"
            maxLength={100}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </form>
        <div>
          <label htmlFor={sortId} className="mb-1 block text-sm font-medium text-ink">
            Sort by
          </label>
          <select
            id={sortId}
            value={sort}
            onChange={(event) =>
              updateParams({
                sort: event.target.value === 'newest' ? null : event.target.value,
                page: null,
              })
            }
            className="block w-full rounded-lg border border-ink/20 bg-cream px-3 py-2 text-base text-ink focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass sm:w-44"
          >
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-6 mb-4 min-h-5 text-sm text-ink-soft" role="status">
        {data &&
          !error &&
          total > 0 &&
          (q ? `${pluralize(total, 'exhibition')} for “${q}”` : pluralize(total, 'exhibition'))}
      </p>

      <ExhibitionGrid
        exhibitions={items}
        loading={loading}
        error={error}
        onRetry={reload}
        empty={empty}
      />

      {!error && items?.length > 0 && (
        <Pagination
          page={page}
          total={total}
          limit={data.limit ?? PAGE_SIZE}
          onPageChange={changePage}
          className="mt-10"
        />
      )}
    </main>
  );
}
