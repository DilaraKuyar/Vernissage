// API calls for the artworks users make in PhotoStudio (/api/user-artworks).
import http from './http.js';

// formData has: image (JPEG), title, styleMetObjectId. Returns { id, title, imageUrl, ... }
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
