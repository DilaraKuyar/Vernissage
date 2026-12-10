// Prepares exhibition.items for display: keeps items with a valid slot and an image, one per slot, sorted by slot.
import { SLOTS } from '../../../config/roomLayout.js';

function isValidSlot(slot) {
  return Number.isInteger(slot) && slot >= 0 && slot < SLOTS.length;
}

export function getOrderedItems(items) {
  if (!Array.isArray(items)) return [];
  const usedSlots = new Set();
  return items
    .filter((item) => isValidSlot(item?.slot) && item.artwork?.imageUrl)
    .sort((a, b) => a.slot - b.slot)
    .filter((item) => {
      if (usedSlots.has(item.slot)) return false;
      usedSlots.add(item.slot);
      return true;
    });
}
