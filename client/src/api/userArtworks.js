// API calls for the artworks users make in PhotoStudio (/api/user-artworks).
import http from './http.js';

// formData has: image (JPEG), title, styleMetObjectId, and for editing later: original (the 1024 px photo,
// JPEG) and brushSize, colorStrength, grain. Returns { id, title, imageUrl, hasOriginal, settings, ... }
export async function uploadUserArtwork(formData) {
  const { data } = await http.post('/user-artworks', formData);
  return data;
}

// Returns { items, max }
export async function getMyArtworks({ signal } = {}) {
  const { data } = await http.get('/user-artworks/mine', { signal });
  return data;
}

export async function deleteUserArtwork(id) {
  await http.delete(`/user-artworks/${id}`);
}

// What deleting it would change: { exhibitions: [{ id, title, status, artworksLeft, becomesDraft }],
// minItemsToPublish }. A published exhibition left with too few artworks goes back to draft.
export async function getUserArtworkUsage(id, { signal } = {}) {
  const { data } = await http.get(`/user-artworks/${id}/usage`, { signal });
  return data;
}

// Saves an edit of the user's own artwork; the id stays the same and imageUrl gets a new ?v=.
// body is FormData (new image, settings, title) or a plain object (just { title } for old photos).
export async function updateUserArtwork(id, body) {
  const { data } = await http.patch(`/user-artworks/${id}`, body);
  return data;
}

// The photo the artwork was made from (owner only), as a Blob for PhotoStudio
export async function getUserArtworkOriginal(id, { signal } = {}) {
  const { data } = await http.get(`/user-artworks/${id}/original`, {
    responseType: 'blob',
    signal,
  });
  return data;
}
