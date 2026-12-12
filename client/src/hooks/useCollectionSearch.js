// Hook that searches the Met collection and supports "Load more".
// Used by CollectionPage, PhotoStudio and D's ArtworkPicker.
// Usage: const { items, total, loading, loadingMore, error, hasMore, loadMore, retry } = useCollectionSearch({ q, departmentId })
import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, searchCollection } from '../api/collection.js';

export function useCollectionSearch({ q, departmentId, limit = 20 }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const controllerRef = useRef(null);

  const query = (q || '').trim();

  // Loads one page. If append is true, the new results are added to the end of the list.
  const load = useCallback(
    async (pageToLoad, append) => {
      controllerRef.current?.abort(); // cancel the old request if the user searches again quickly
      const controller = new AbortController();
      controllerRef.current = controller;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');

      try {
        const result = await searchCollection(
          { q: query, departmentId, page: pageToLoad, limit },
          { signal: controller.signal }
        );
        // The same artwork can come twice from the Met, so we skip duplicates
        setItems((old) => {
          const list = append ? [...old] : [];
          const seen = new Set(list.map((a) => a.metObjectId));
          for (const artwork of result.items) {
            if (!seen.has(artwork.metObjectId)) list.push(artwork);
          }
          return list;
        });
        setTotal(result.total);
        setPage(pageToLoad);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(getErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [query, departmentId, limit]
  );

  // New search text or department: start again from page 1
  useEffect(() => {
    if (!query) {
      setItems([]);
      setTotal(0);
      return undefined;
    }
    load(1, false);
    return () => controllerRef.current?.abort();
  }, [query, load, retryCount]);

  const hasMore = page * limit < total;
  const loadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) load(page + 1, true);
  }, [loading, loadingMore, hasMore, load, page]);
  const retry = useCallback(() => setRetryCount((n) => n + 1), []);

  return { items, total, loading, loadingMore, error, hasMore, loadMore, retry };
}
