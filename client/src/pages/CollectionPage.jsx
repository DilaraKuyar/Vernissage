// Collection page (/collection): search the Met, filter by department and "Load more".
// The search text and department are kept in the URL (?q=monet&dept=11) so the back button works.
// Before the user searches, the box is empty and the page shows the Met's highlights (HIGHLIGHTS);
// ?q= only goes into the URL when the user searches for something.
import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import ArtworkGrid from '../components/collection/ArtworkGrid.jsx';
import DepartmentFilter from '../components/collection/DepartmentFilter.jsx';
import SearchBar from '../components/collection/SearchBar.jsx';
import { useCollectionSearch } from '../hooks/useCollectionSearch.js';
import { useDepartments } from '../hooks/useDepartments.js';

// What the highlights are made of; never shown in the search box or the URL. The Met's highlights in
// European Paintings are almost all public domain with an image, so few requests are wasted.
// A department chosen in the filter replaces European Paintings.
const HIGHLIGHTS = { q: '*', departmentId: 11, isHighlight: true };

export default function CollectionPage() {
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
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6">
        <h1 className="font-serif text-3xl text-neutral-900">The Met Collection</h1>
        <p className="mt-1 text-neutral-600">
          Explore public domain artworks from The Metropolitan Museum of Art.
        </p>
      </header>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <SearchBar
          value={q}
          onSearch={handleSearch}
          placeholder="Search the collection…"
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
        <h2 className="mb-3 font-serif text-xl text-ink">Highlights from the collection</h2>
      ) : (
        !loading &&
        !error &&
        total > 0 && (
          <p className="mb-3 text-sm text-neutral-500">
            About {total.toLocaleString()} results for “{q}”
          </p>
        )
      )}

      <ArtworkGrid
        artworks={items}
        loading={loading}
        error={error}
        onRetry={retry}
        incomplete={incomplete}
      />

      {hasMore && !loading && !error && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="rounded-lg border border-neutral-300 px-6 py-2 font-medium hover:bg-neutral-50 disabled:opacity-50"
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </main>
  );
}
