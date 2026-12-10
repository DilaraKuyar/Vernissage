// Dev-only in-memory stand-in for the reactions endpoint and the exhibition refetch (no network, no server).
import { REACTION_TYPES } from '../components/gallery3d/utils/reactions.js';

const RESPONSE_DELAY_MS = 300;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Holds a private copy of one mock exhibition; the dev page shows snapshots of it.
export function createFakeBackend(exhibition) {
  const data = structuredClone(exhibition);
  const findItem = (itemKey) => data.items.find((item) => item.artwork.itemKey === itemKey);

  return {
    // What GET /api/exhibitions/:id would return right now.
    snapshot: () => structuredClone(data),

    // POST /api/exhibitions/:id/items/:itemKey/reactions for this browser's visitor, after a short delay.
    async react(itemKey, type, { fail = false } = {}) {
      await wait(RESPONSE_DELAY_MS);
      if (fail) throw new Error('Fake reaction failure ("Fail reactions" is on)');
      const item = findItem(itemKey);
      if (!item) throw new Error(`Unknown itemKey ${itemKey}`);
      const counts = { moving: 0, surprising: 0, thoughtful: 0, ...item.reactions };
      if (item.myReaction) counts[item.myReaction] -= 1;
      item.myReaction = item.myReaction === type ? null : type;
      if (item.myReaction) counts[item.myReaction] += 1;
      item.reactions = counts;
      return { counts: { ...counts }, myReaction: item.myReaction };
    },

    // Someone on another device reacts (shows up in the next snapshot). With itemKey, that artwork gets the
    // reaction with probability `chance` (default: always); otherwise a random artwork does.
    addVisitorReaction({ itemKey = null, chance = 1 } = {}) {
      if (data.items.length === 0) return null;
      const preferred = itemKey && Math.random() < chance ? findItem(itemKey) : null;
      const item = preferred ?? data.items[Math.floor(Math.random() * data.items.length)];
      const type = REACTION_TYPES[Math.floor(Math.random() * REACTION_TYPES.length)];
      item.reactions = { moving: 0, surprising: 0, thoughtful: 0, ...item.reactions };
      item.reactions[type] += 1;
      return { itemKey: item.artwork.itemKey, type };
    },
  };
}
