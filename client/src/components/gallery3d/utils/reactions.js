// Reaction helpers: the three types, safe counts, the toggle rule of plan section 6, the most-reacted artwork and
// which counts rose with fresh data (other visitors' reactions).

export const REACTION_TYPES = ['moving', 'surprising', 'thoughtful'];

// Always returns all three counts as non-negative numbers (missing ones become 0).
export function normalizeCounts(counts) {
  const result = {};
  for (const type of REACTION_TYPES) {
    const value = Number(counts?.[type]);
    result[type] = Number.isFinite(value) && value > 0 ? value : 0;
  }
  return result;
}

export function totalReactions(counts) {
  return REACTION_TYPES.reduce((sum, type) => sum + (counts?.[type] ?? 0), 0);
}

// Same rule as the API: the same type again removes the reaction, another type replaces it.
export function toggleReaction({ reactions, myReaction }, type) {
  const counts = normalizeCounts(reactions);
  if (myReaction) counts[myReaction] = Math.max(0, counts[myReaction] - 1);
  if (myReaction === type) return { reactions: counts, myReaction: null };
  counts[type] += 1;
  return { reactions: counts, myReaction: type };
}

// Slot of the artwork with the most reactions, or null when every total is 0 or the top is shared.
export function getMostReactedSlot(items) {
  let bestSlot = null;
  let bestTotal = 0;
  let tied = false;
  for (const item of items) {
    const total = totalReactions(item.reactions);
    if (total > bestTotal) {
      bestSlot = item.slot;
      bestTotal = total;
      tied = false;
    } else if (total === bestTotal && total > 0) {
      tied = true;
    }
  }
  return tied ? null : bestSlot;
}

// Compares the counts on screen with fresh items from the page (after onRefresh) and returns
// { [itemKey]: { [type]: increase } } for every count that went up, or null when none did.
// local holds this visitor's own changes (useReactions); artworks with a click still being saved are skipped,
// so a count only counts as "from another visitor" when this visitor's own click cannot explain it.
export function findCountIncreases(previousItems, nextItems, local = {}) {
  const previousByKey = new Map(previousItems.map((item) => [item.artwork?.itemKey, item]));
  const result = {};
  for (const item of nextItems) {
    const key = item.artwork?.itemKey;
    const entry = local[key];
    const previous = previousByKey.get(key);
    if (!key || entry?.pending || (!entry && !previous)) continue;
    const shown = entry ? entry.reactions : normalizeCounts(previous.reactions);
    const fresh = normalizeCounts(item.reactions);
    const increases = {};
    for (const type of REACTION_TYPES) {
      if (fresh[type] > shown[type]) increases[type] = fresh[type] - shown[type];
    }
    if (Object.keys(increases).length > 0) result[key] = increases;
  }
  return Object.keys(result).length > 0 ? result : null;
}
