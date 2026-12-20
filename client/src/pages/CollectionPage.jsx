// Collection page (/collection): search the Met, filter by department and "Load more".
// The search text and department are kept in the URL (?q=monet&dept=11) so the back button works.
// Before the user searches, the box is empty and the page shows the Met's highlights (HIGHLIGHTS);
// ?q= only goes into the URL when the user searches for something.
import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import ArtworkGrid from '../components/collection/ArtworkGrid.jsx';
import DepartmentFilter from '../components/collection/DepartmentFilter.jsx';
import SearchBar from '../components/collection/SearchBar.jsx';
import Button from '../components/ui/Button.jsx';
import { HIGHLIGHTS } from '../config/collection.js';
import { useCollectionSearch } from '../hooks/useCollectionSearch.js';
import { useDepartments } from '../hooks/useDepartments.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatNumber } from '../utils/format.js';

// A department chosen in the filter replaces the highlights' European Paintings.
export default function CollectionPage() {
  useDocumentTitle('The collection');
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') || '').trim(); // what the user searched for ('' = nothing yet)
  const departmentId = Number(params.get('dept')) || '';

  const { departments, failed } = useDepartments();
  const { items, total, incomplete, loading, loadingMore, error, hasMore, loadMore, retry } =
    useCollectionSearch(
      q
        ? { q, departmentId }
        : { ...HIGHLIGHTS, departmentId: departmentId || HIGHLIGHTS.departmentId }
    );

  // Changes one value in the URL (empty value = remove it)
  const updateParam = useCallback(
    (key, value) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (value === '' || value === null || value === undefined) next.delete(key);
        else next.set(key, String(value));
        return next;
      });
    },
    [setParams]
  );

  const handleSearch = useCallback((text) => updateParam('q', text), [updateParam]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <header className="mb-8">
        <div className="flex items-center gap-4">
          <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
            The Met · Open Access
          </p>
          <span
            aria-hidden="true"
            className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent sm:w-28"
          />
        </div>
        <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
          The Met Collection
        </h1>
        <p className="mt-2.5 max-w-2xl text-ink-soft">
          Explore public domain masterpieces in their true proportions and bring them into your own
          3D gallery.
        </p>
      </header>

      <div className="mb-8 flex flex-col gap-3 rounded-2xl border border-ink/10 bg-ivory/82 p-4 shadow-sm shadow-ink/5 backdrop-blur-md sm:flex-row sm:items-center">
        <SearchBar
          value={q}
          onSearch={handleSearch}
          placeholder="Search artists, titles, movements…"
          allowEmpty
        />
        <DepartmentFilter
          departments={departments}
          disabled={failed}
          value={departmentId}
          onChange={(id) => updateParam('dept', id)}
        />
      </div>

      {!q ? (
        <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-ink/10 pb-3">
          <h2 className="font-serif text-2xl text-ink">Highlights from the collection</h2>
          <span className="text-xs tracking-wide text-ink-soft uppercase">CC0 Public Domain</span>
        </div>
      ) : (
        !loading &&
        !error &&
        total > 0 && (
          <p className="mb-5 text-sm text-ink-soft" role="status">
            About {formatNumber(total)} results for “{q}”
          </p>
        )
      )}

      <ArtworkGrid
        artworks={items}
        loading={loading}
        error={error}
        onRetry={retry}
        incomplete={incomplete}
        layout="masonry"
      />

      {hasMore && !loading && !error && (
        <div className="mt-10 text-center">
          <Button variant="secondary" size="lg" onClick={loadMore} loading={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more artworks'}
          </Button>
        </div>
      )}
    </main>
  );
}
