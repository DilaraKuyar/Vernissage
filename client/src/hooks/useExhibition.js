// Loads one exhibition for ExhibitionPage (GET /api/exhibitions/:id, always with the visitorId).
// Usage: const { exhibition, loading, error, notFound, reload, refresh, update } = useExhibition(id)
// - notFound: no such exhibition, or someone else's draft (the server answers 404 for both)
// - reload(): loads again after an error (shows the loading state)
// - refresh(): loads again silently: no loading state, what is on screen stays until the new data arrives,
//   and a failed refresh keeps it. The 3D room calls it every few seconds while an info panel is open.
// - update(changes): changes the exhibition on screen, e.g. after a like ({ likedByMe, likesCount }),
//   or with a function (exhibition) => newExhibition
import { useCallback, useEffect, useRef, useState } from 'react';
import { getExhibition } from '../api/exhibitions.js';
import { getApiError, isCanceled } from '../api/http.js';

const OBJECT_ID = /^[a-f0-9]{24}$/i; // anything else can't be an exhibition id

export function useExhibition(id, invite) {
  const [state, setState] = useState({
    exhibition: null,
    loading: true,
    error: null,
    notFound: false,
  });
  const [reloadCount, setReloadCount] = useState(0);
  const silent = useRef({ promise: null, controller: null }); // the refresh in flight, if any

  useEffect(() => {
    if (!OBJECT_ID.test(id)) {
      setState({ exhibition: null, loading: false, error: null, notFound: true });
      return undefined;
    }
    const controller = new AbortController();
    setState({ exhibition: null, loading: true, error: null, notFound: false });
    getExhibition(id, undefined, { signal: controller.signal, invite })
      .then((exhibition) => setState({ exhibition, loading: false, error: null, notFound: false }))
      .catch((err) => {
        if (isCanceled(err)) return;
        const apiError = getApiError(err, "The exhibition couldn't be loaded.");
        const notFound = apiError.status === 404;
        setState({
          exhibition: null,
          loading: false,
          error: notFound ? null : apiError.message,
          notFound,
        });
      });
    return () => {
      controller.abort();
      silent.current.controller?.abort(); // a refresh of the old exhibition is not needed any more
    };
  }, [id, invite, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  const refresh = useCallback(() => {
    if (silent.current.promise) return silent.current.promise; // never two at the same time
    const controller = new AbortController();
    const promise = getExhibition(id, undefined, { signal: controller.signal, invite })
      .then((fresh) =>
        setState((old) => (old.exhibition?._id === fresh._id ? { ...old, exhibition: fresh } : old))
      )
      .catch((err) => {
        if (!isCanceled(err)) throw err; // the 3D room logs it and keeps the old counts
      })
      .finally(() => {
        silent.current = { promise: null, controller: null };
      });
    silent.current = { promise, controller };
    return promise;
  }, [id, invite]);

  const update = useCallback((changes) => {
    setState((old) => {
      if (!old.exhibition) return old;
      const next =
        typeof changes === 'function' ? changes(old.exhibition) : { ...old.exhibition, ...changes };
      return { ...old, exhibition: next };
    });
  }, []);

  return { ...state, reload, refresh, update };
}
