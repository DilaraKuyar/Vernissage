// API calls for exhibitions (/api/exhibitions).
// NOTE: B and A only needed these few calls (ArtworkPage "Add to my exhibition" and AdminPage).
// D can add the other calls (create, like, comments...) to this same file.
import http from './http.js';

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

export async function getExhibition(id) {
  const { data } = await http.get(`/exhibitions/${id}`);
  return data;
}

export async function updateExhibition(id, changes) {
  const { data } = await http.patch(`/exhibitions/${id}`, changes);
  return data;
}

export async function deleteExhibition(id) {
  await http.delete(`/exhibitions/${id}`);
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
