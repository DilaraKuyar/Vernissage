// Comments of one exhibition, newest first, with "Load more", adding, editing and deleting.
// Usage: const { comments, total, loading, error, hasMore, loadMore, loadingMore, moreError,
//   reload, add, edit, remove } = useComments(exhibitionId, enabled)
// add, edit and remove return promises that reject with the API error, so forms can show it.
import { useCallback, useEffect, useState } from 'react';
import { addComment, deleteComment, listComments, updateComment } from '../api/comments.js';
import { getApiError, isCanceled } from '../api/http.js';

const PAGE_SIZE = 10;

// Adds the comments of a new page; the ones already on screen are skipped
function appendNew(list, more) {
  const seen = new Set(list.map((c) => c._id));
  return [...list, ...more.filter((c) => !seen.has(c._id))];
}

export function useComments(exhibitionId, enabled = true, invite) {
  const [state, setState] = useState({ comments: [], total: 0, loading: true, error: null });
  const [more, setMore] = useState({ loading: false, error: null });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!enabled || !exhibitionId) return undefined;
    const controller = new AbortController();
    setState({ comments: [], total: 0, loading: true, error: null });
    setMore({ loading: false, error: null });
    listComments(exhibitionId, { page: 1, limit: PAGE_SIZE, invite }, { signal: controller.signal })
      .then((data) =>
        setState({ comments: data.items, total: data.total, loading: false, error: null })
      )
      .catch((err) => {
        if (isCanceled(err)) return;
        setState((old) => ({
          ...old,
          loading: false,
          error: getApiError(err, "Comments couldn't be loaded.").message,
        }));
      });
    return () => controller.abort();
  }, [exhibitionId, enabled, invite, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  // The list on screen is always the newest N comments, so the next ones start at N. The server pages by
  // page number: asking for the page that contains comment N never skips one, even after adds or deletes;
  // the ones we already have are dropped by appendNew. If that page brings only a few new ones (after a
  // delete), the next page is fetched too, so one click shows up to a page of new comments.
  const loadMore = useCallback(async () => {
    if (more.loading) return;
    setMore({ loading: true, error: null });
    try {
      let list = state.comments;
      let page = Math.floor(list.length / PAGE_SIZE) + 1;
      let total = state.total;
      const fetched = [];
      for (let added = 0; added < PAGE_SIZE && list.length < total; page += 1) {
        const data = await listComments(exhibitionId, { page, limit: PAGE_SIZE, invite });
        const next = appendNew(list, data.items);
        added += next.length - list.length;
        fetched.push(...data.items);
        list = next;
        total = data.total;
        if (data.items.length < PAGE_SIZE) break; // that was the last page
      }
      setState((old) => ({ ...old, comments: appendNew(old.comments, fetched), total }));
      setMore({ loading: false, error: null });
    } catch (err) {
      setMore({
        loading: false,
        error: getApiError(err, "More comments couldn't be loaded.").message,
      });
    }
  }, [exhibitionId, invite, more.loading, state.comments, state.total]);

  const add = useCallback(
    async (text) => {
      const comment = await addComment(exhibitionId, text, { invite });
      setState((old) => ({ ...old, comments: [comment, ...old.comments], total: old.total + 1 }));
      return comment;
    },
    [exhibitionId, invite]
  );

  const edit = useCallback(async (commentId, text) => {
    const updated = await updateComment(commentId, text);
    setState((old) => ({
      ...old,
      comments: old.comments.map((c) => (c._id === commentId ? updated : c)),
    }));
    return updated;
  }, []);

  const remove = useCallback(async (commentId) => {
    await deleteComment(commentId);
    setState((old) => ({
      ...old,
      comments: old.comments.filter((c) => c._id !== commentId),
      total: Math.max(0, old.total - 1),
    }));
  }, []);

  return {
    ...state,
    hasMore: state.comments.length < state.total,
    loadMore,
    loadingMore: more.loading,
    moreError: more.error,
    reload,
    add,
    edit,
    remove,
  };
}
