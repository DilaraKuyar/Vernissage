// Runs an API call when the page opens (and when deps change) and gives { data, loading, error, reload }.
// Usage: const { data, loading, error, reload } = useFetch(({ signal }) => getSomething(id, { signal }), [id]);
import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiError, isCanceled } from '../api/http.js';

export function useFetch(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [reloadCount, setReloadCount] = useState(0);

  // Always call the latest fetcher, but only run again when deps or reloadCount change
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState((old) => ({ ...old, loading: true, error: null }));

    Promise.resolve()
      .then(() => fetcherRef.current({ signal: controller.signal }))
      .then((data) => {
        if (active) setState({ data, loading: false, error: null });
      })
      .catch((err) => {
        // A cancelled request means the page moved on; its answer is not needed any more
        if (!active || isCanceled(err)) return;
        setState((old) => ({ ...old, loading: false, error: getApiError(err).message }));
      });

    return () => {
      active = false;
      controller.abort();
    };
    // deps come from the caller, the same way as useEffect's dependency list
  }, [...deps, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
