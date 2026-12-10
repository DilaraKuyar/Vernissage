// Reaction state of the room: the exhibition's counts plus this visitor's optimistic clicks, synced with onReact,
// and which counts other visitors raised in the latest refresh.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { REACTION_ERROR_MS } from '../../../config/gallerySettings.js';
import { findCountIncreases, normalizeCounts, toggleReaction } from '../utils/reactions.js';

// Keeps only the entries whose click is still being saved.
function keepPending(local) {
  return Object.fromEntries(Object.entries(local).filter(([, entry]) => entry.pending));
}

// items: the ordered exhibition items from props; onReact: GalleryScene's optional prop.
// Returns the items with the counts to show, react(item, type), isPending(itemKey), failedKey and liveIncrease:
// { id, byKey: { [itemKey]: { [type]: increase } } } for the latest refresh that raised a count (id grows by 1
// each time), or null before any.
export function useReactions(items, onReact) {
  // itemKey -> { reactions, myReaction, pending }: what this visitor's clicks changed locally.
  const [local, setLocal] = useState({});
  const [syncedItems, setSyncedItems] = useState(items);
  const [failure, setFailure] = useState(null); // { itemKey } of the last click that could not be saved
  const [liveIncrease, setLiveIncrease] = useState(null);
  const pendingKeys = useRef(new Set());
  const itemsVersion = useRef(0);

  // New data from the page (e.g. after onRefresh) replaces local numbers, except where a click is still saving.
  // Counts that rose compared with what was on screen came from other visitors.
  if (items !== syncedItems) {
    const increases = findCountIncreases(syncedItems, items, local);
    setSyncedItems(items);
    setLocal(keepPending);
    if (increases) setLiveIncrease((prev) => ({ id: (prev?.id ?? 0) + 1, byKey: increases }));
  }
  useEffect(() => {
    itemsVersion.current += 1;
  }, [items]);

  useEffect(() => {
    if (!failure) return undefined;
    const timer = setTimeout(() => setFailure(null), REACTION_ERROR_MS);
    return () => clearTimeout(timer);
  }, [failure]);

  const liveItems = useMemo(
    () =>
      items.map((item) => {
        const entry = local[item.artwork.itemKey];
        return {
          ...item,
          reactions: entry ? entry.reactions : normalizeCounts(item.reactions),
          myReaction: entry ? entry.myReaction : (item.myReaction ?? null),
        };
      }),
    [items, local]
  );

  // item: one of the returned items (its counts are what the visitor sees right now).
  const react = useCallback(
    async (item, type) => {
      const key = item?.artwork?.itemKey;
      if (!onReact || !key || pendingKeys.current.has(key)) return;
      const before = { reactions: item.reactions, myReaction: item.myReaction };
      const optimistic = toggleReaction(before, type);
      const versionAtClick = itemsVersion.current;

      pendingKeys.current.add(key);
      setFailure(null);
      setLocal((prev) => ({ ...prev, [key]: { ...optimistic, pending: true } }));
      try {
        const result = await onReact(key, type);
        setLocal((prev) => ({
          ...prev,
          [key]: {
            reactions: result?.counts ? normalizeCounts(result.counts) : optimistic.reactions,
            myReaction:
              result?.myReaction !== undefined ? result.myReaction : optimistic.myReaction,
            pending: false,
          },
        }));
      } catch (error) {
        console.warn('Reaction could not be saved:', error);
        // Roll back to what was shown before the click; if fresher data arrived meanwhile, show that instead.
        setLocal((prev) => {
          const next = { ...prev };
          if (itemsVersion.current === versionAtClick) next[key] = { ...before, pending: false };
          else delete next[key];
          return next;
        });
        setFailure({ itemKey: key });
      } finally {
        pendingKeys.current.delete(key);
      }
    },
    [onReact]
  );

  const isPending = useCallback((itemKey) => Boolean(local[itemKey]?.pending), [local]);

  return {
    items: liveItems,
    react,
    isPending,
    failedKey: failure?.itemKey ?? null,
    liveIncrease,
  };
}
