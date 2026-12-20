// The exhibition editor's state and its rules: limits (same as the server's validator), placing, swapping and
// removing artworks on the 12 slots, and turning the state into the API's request body.
// State: { title, description, roomTheme, coverMetObjectId, items: { [slot]: { artwork, wallText } } }.
import { ROOM, SLOTS } from '../config/roomLayout.js';

// Same limits as server/src/validators/exhibitions.js and the publish rule in its controller.
export const LIMITS = { titleMin: 3, titleMax: 80, descriptionMax: 1000, wallTextMax: 500 };
export const MIN_ITEMS_TO_PUBLISH = 3;
export const ROOM_THEMES = ['white', 'dark', 'warm'];
export const VISIBILITY_MODES = ['public', 'unlisted', 'private'];

export function emptyEditor() {
  return {
    title: '',
    description: '',
    roomTheme: 'white',
    visibility: 'public',
    coverMetObjectId: null,
    items: {},
  };
}

// From GET /api/exhibitions/:id (items carry the full artwork) to editor state.
export function fromExhibition(exhibition) {
  const items = {};
  for (const item of exhibition.items) {
    items[item.slot] = { artwork: item.artwork, wallText: item.wallText || '' };
  }
  return {
    title: exhibition.title,
    description: exhibition.description || '',
    roomTheme: exhibition.roomTheme,
    visibility: exhibition.visibility || 'public',
    coverMetObjectId: exhibition.coverMetObjectId ?? null,
    items,
  };
}

// A PhotoStudio artwork (POST /user-artworks or GET /user-artworks/mine) as the editor's artwork summary,
// the same shape the exhibition detail uses for it (the artist is the curator's username).
export function fromUserArtwork(artwork, username = '') {
  const id = String(artwork.id ?? artwork._id);
  return {
    source: 'user',
    itemKey: `user:${id}`,
    userArtworkId: id,
    title: artwork.title,
    artist: username,
    imageUrl: artwork.imageUrl ?? `/api/user-artworks/${id}/image`,
    // For editing in PhotoStudio (only in the owner's own list)
    hasOriginal: Boolean(artwork.hasOriginal),
    styleMetObjectId: artwork.styleMetObjectId ?? null,
    settings: artwork.settings ?? null,
  };
}

// After an edit: every placed copy of that user artwork gets the new title and image address
export function withUpdatedArtwork(items, artwork) {
  const next = {};
  for (const [slot, item] of Object.entries(items)) {
    const same = String(item.artwork.userArtworkId) === String(artwork.userArtworkId);
    next[slot] = same
      ? { ...item, artwork: { ...item.artwork, title: artwork.title, imageUrl: artwork.imageUrl } }
      : item;
  }
  return next;
}

// Drops a deleted user artwork from a request body (the server removes it from exhibitions itself)
export function withoutUserArtwork(payload, userArtworkId) {
  return {
    ...payload,
    items: payload.items.filter((item) => String(item.userArtworkId) !== String(userArtworkId)),
  };
}

export function artworkKey(artwork) {
  return (
    artwork.itemKey ?? `${artwork.source ?? 'met'}:${artwork.metObjectId ?? artwork.userArtworkId}`
  );
}

// Placed items sorted by slot: [{ slot, artwork, wallText }]
export function placedItems(items) {
  return Object.entries(items)
    .map(([slot, item]) => ({ slot: Number(slot), ...item }))
    .sort((a, b) => a.slot - b.slot);
}

// slot number of the artwork with this key, or null when it is not in the room
export function slotOf(items, key) {
  const found = placedItems(items).find((item) => artworkKey(item.artwork) === key);
  return found ? found.slot : null;
}

// Moves the item on fromSlot to toSlot; an item already there goes to fromSlot (they swap).
// The wall text travels with its artwork.
export function moveItem(items, fromSlot, toSlot) {
  if (fromSlot === toSlot || !items[fromSlot]) return items;
  const next = { ...items, [toSlot]: items[fromSlot] };
  if (items[toSlot]) next[fromSlot] = items[toSlot];
  else delete next[fromSlot];
  return next;
}

// Hangs an artwork on toSlot. One that is already in the room is moved (and swaps with what hangs there);
// a new one takes the slot, and an artwork that hung there leaves the room. No artwork is ever added twice.
export function placeArtwork(items, artwork, toSlot) {
  const fromSlot = slotOf(items, artworkKey(artwork));
  if (fromSlot !== null) return moveItem(items, fromSlot, toSlot);
  return { ...items, [toSlot]: { artwork, wallText: '' } };
}

export function removeItem(items, slot) {
  const next = { ...items };
  delete next[slot];
  return next;
}

// The cover the server will use: the chosen one while it is still in the room, else null (= first artwork)
function effectiveCover(state) {
  const { coverMetObjectId } = state;
  const inRoom = placedItems(state.items).some(
    (item) => item.artwork.source === 'met' && item.artwork.metObjectId === coverMetObjectId
  );
  return inRoom ? coverMetObjectId : null;
}

// Request body for POST / PATCH /api/exhibitions(/:id). Text is trimmed like the server does.
export function toPayload(state) {
  return {
    title: state.title.trim(),
    description: state.description.trim(),
    roomTheme: state.roomTheme,
    visibility: state.visibility || 'public',
    coverMetObjectId: effectiveCover(state),
    items: placedItems(state.items).map(({ slot, artwork, wallText }) => {
      const ref = { source: artwork.source, slot, wallText: wallText.trim() };
      if (artwork.source === 'user') ref.userArtworkId = artwork.userArtworkId;
      else ref.metObjectId = artwork.metObjectId;
      return ref;
    }),
  };
}

// Client-side check before saving, with the server's limits. Returns { field: message } (empty when fine);
// wall text errors are keyed "wallText.<slot>".
export function validateEditor(state) {
  const errors = {};
  const title = state.title.trim();
  if (title.length < LIMITS.titleMin) {
    errors.title = `The title needs at least ${LIMITS.titleMin} characters.`;
  } else if (title.length > LIMITS.titleMax) {
    errors.title = `The title can have at most ${LIMITS.titleMax} characters.`;
  }
  if (state.description.trim().length > LIMITS.descriptionMax) {
    errors.description = `The curator's text can have at most ${LIMITS.descriptionMax} characters.`;
  }
  for (const { slot, wallText } of placedItems(state.items)) {
    if (wallText.trim().length > LIMITS.wallTextMax) {
      errors[`wallText.${slot}`] = `Wall text can have at most ${LIMITS.wallTextMax} characters.`;
    }
  }
  return errors;
}

// The server's field errors ({ "items.2.wallText": "..." }) in the editor's keys: item indexes become slots.
export function toEditorErrors(fieldErrors, payload) {
  const errors = {};
  for (const [path, message] of Object.entries(fieldErrors)) {
    const match = /^items\.(\d+)\.wallText$/.exec(path);
    if (match) {
      const item = payload.items[Number(match[1])];
      if (item) errors[`wallText.${item.slot}`] = message;
    } else if (/^items(\.|$)/.test(path)) {
      errors.items = message;
    } else {
      errors[path] = message;
    }
  }
  return errors;
}

// Which wall a slot is on, from its position in config/roomLayout.js (the nearest wall).
export function wallOf(slot) {
  const [x, , z] = slot.position;
  const toSideWall = ROOM.width / 2 - Math.abs(x);
  const toEndWall = ROOM.depth / 2 - Math.abs(z);
  if (toEndWall < toSideWall) return z < 0 ? 'north' : 'south';
  return x < 0 ? 'west' : 'east';
}

// Where a slot sits along its wall, 0..1 from the plan's left (north/south walls) or top (east/west walls).
export function slotOffset(slot) {
  const [x, , z] = slot.position;
  const wall = wallOf(slot);
  return wall === 'north' || wall === 'south'
    ? (x + ROOM.width / 2) / ROOM.width
    : (z + ROOM.depth / 2) / ROOM.depth;
}

// Slot numbers as people read them: 1-12 (the API and config use 0-11)
export function placeLabel(slot) {
  return `Place ${slot + 1}`;
}

export const SLOTS_BY_WALL = ['north', 'east', 'south', 'west'].reduce((byWall, wall) => {
  byWall[wall] = SLOTS.filter((slot) => wallOf(slot) === wall);
  return byWall;
}, {});

// The editor's current state (unsaved changes included) in the shape GalleryScene expects, for the 3D preview.
// Nobody has reacted in a preview, so every count is 0.
export function toPreviewExhibition(state, { id = 'preview', username = '' } = {}) {
  return {
    _id: id,
    title: state.title.trim() || 'Untitled exhibition',
    description: state.description.trim(),
    roomTheme: state.roomTheme,
    owner: { username },
    items: placedItems(state.items).map(({ slot, artwork, wallText }) => ({
      slot,
      wallText: wallText.trim(),
      artwork,
      reactions: { moving: 0, surprising: 0, thoughtful: 0 },
      myReaction: null,
    })),
  };
}
