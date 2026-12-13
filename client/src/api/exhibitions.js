// API calls for exhibitions (/api/exhibitions): lists, detail, changes, views, likes and reactions.
// Comments are in api/comments.js.
import { getVisitorId } from '../utils/visitorId.js';
import http, { TOKEN_KEY } from './http.js';

// Published exhibitions. params: { q, sort: 'newest' | 'popular', featured, page, limit }
// Returns { items, total, page, limit }; signal (optional) cancels the request
export async function listExhibitions(params = {}, { signal } = {}) {
  const { data } = await http.get('/exhibitions', { params, signal });
  return data;
}

// Returns all of my exhibitions as an array (drafts too), last updated first
export async function getMyExhibitions({ signal } = {}) {
  const { data } = await http.get('/exhibitions/mine', { signal });
  return data.items;
}

// Exhibition detail (plan section 6). Always sent with ?visitorId=, so a guest's own reactions come back
// in each item's myReaction (for a logged-in user the server uses the account instead).
export async function getExhibition(id, visitorId = getVisitorId(), { signal } = {}) {
  const { data } = await http.get(`/exhibitions/${id}`, { params: { visitorId }, signal });
  return data;
}

// New exhibition (always a draft). fields: { title, description, roomTheme, items }. Returns the stored
// exhibition with item references ({ source, metObjectId / userArtworkId, slot, wallText }).
export async function createExhibition(fields) {
  const { data } = await http.post('/exhibitions', fields);
  return data;
}

// Partial update: { title, description, roomTheme, items, coverMetObjectId, status }. Returns the stored exhibition.
export async function updateExhibition(id, changes) {
  const { data } = await http.patch(`/exhibitions/${id}`, changes);
  return data;
}

export async function deleteExhibition(id) {
  await http.delete(`/exhibitions/${id}`);
}

// Counts one visit (published exhibitions only). Returns { viewsCount }
export async function addView(id) {
  const { data } = await http.post(`/exhibitions/${id}/view`);
  return data;
}

// Likes or unlikes (logged-in users only). Returns { liked, likesCount }
export async function toggleLike(id) {
  const { data } = await http.post(`/exhibitions/${id}/like`);
  return data;
}

// type: 'moving' | 'surprising' | 'thoughtful'; the same type again removes the reaction.
// Guests send their visitorId in the body. itemKey has a ":" ("met:436535"), so it is encoded for the URL.
// Returns { counts: { moving, surprising, thoughtful }, myReaction }
export async function reactToItem(id, itemKey, type) {
  const body = { type };
  if (!localStorage.getItem(TOKEN_KEY)) body.visitorId = getVisitorId();
  const { data } = await http.post(
    `/exhibitions/${id}/items/${encodeURIComponent(itemKey)}/reactions`,
    body
  );
  return data;
}

// The detail endpoint returns items with a full "artwork" object.
// PATCH needs the short form, so this turns them back into { source, metObjectId / userArtworkId, slot, wallText }.
export function toItemRefs(items) {
  return items.map((item) => {
    const ref = { source: item.artwork.source, slot: item.slot, wallText: item.wallText || '' };
    if (ref.source === 'met') ref.metObjectId = item.artwork.metObjectId;
    else ref.userArtworkId = item.artwork.userArtworkId;
    return ref;
  });
}
