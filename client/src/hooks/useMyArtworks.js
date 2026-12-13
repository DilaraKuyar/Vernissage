// The logged-in user's PhotoStudio artworks (GET /api/user-artworks/mine) as editor artworks, newest first.
// add() shows a just-saved one at once; remove() deletes one on the server (it also leaves every exhibition).
import { useCallback, useMemo, useState } from 'react';
import { deleteUserArtwork, getMyArtworks } from '../api/userArtworks.js';
import { fromUserArtwork } from '../utils/editorState.js';
import { useFetch } from './useFetch.js';

export function useMyArtworks(username) {
  const { data, loading, error, reload } = useFetch(({ signal }) => getMyArtworks({ signal }), []);
  const [added, setAdded] = useState([]);
  const [removedIds, setRemovedIds] = useState([]);

  const items = useMemo(() => {
    if (!data) return [];
    const loaded = data.items.map((artwork) => fromUserArtwork(artwork, username));
    const loadedIds = new Set(loaded.map((artwork) => artwork.userArtworkId));
    return [...added.filter((artwork) => !loadedIds.has(artwork.userArtworkId)), ...loaded].filter(
      (artwork) => !removedIds.includes(artwork.userArtworkId)
    );
  }, [data, added, removedIds, username]);

  const add = useCallback((artwork) => setAdded((old) => [artwork, ...old]), []);

  const remove = useCallback(async (userArtworkId) => {
    await deleteUserArtwork(userArtworkId);
    setRemovedIds((old) => [...old, userArtworkId]);
  }, []);

  return { items, max: data?.max ?? 20, loading, error, reload, add, remove };
}
