// Reaction helpers: the three types, safe counts, the toggle rule of plan section 6 and the most-reacted artwork.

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
