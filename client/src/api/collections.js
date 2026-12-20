// API calls for personal artwork collections (/api/collections).
import http from './http.js';

export async function getMyCollections({ signal } = {}) {
  const { data } = await http.get('/collections/mine', { signal });
  return data.items;
}

export async function getPublicCollectionsByCurator(username, { signal } = {}) {
  const { data } = await http.get(`/collections/curator/${encodeURIComponent(username)}`, {
    signal,
  });
  return data.items;
}

export async function getCollection(id, { signal } = {}) {
  const { data } = await http.get(`/collections/${id}`, { signal });
  return data;
}

export async function createCollection({ name, description = '', visibility = 'private' }) {
  const { data } = await http.post('/collections', { name, description, visibility });
  return data;
}

export async function updateCollection(id, fields) {
  const { data } = await http.patch(`/collections/${id}`, fields);
  return data;
}

export async function uploadCollectionCover(id, blob) {
  const form = new FormData();
  form.append('cover', blob, 'cover.jpg');
  const { data } = await http.put(`/collections/${id}/cover`, form);
  return data;
}

export async function deleteCollectionCover(id) {
  const { data } = await http.delete(`/collections/${id}/cover`);
  return data;
}

export async function deleteCollection(id) {
  await http.delete(`/collections/${id}`);
}

export async function addArtworkToCollection(collectionId, artwork, note = '') {
  const { data } = await http.post(`/collections/${collectionId}/items`, {
    metObjectId: artwork.metObjectId,
    title: artwork.title,
    artist: artwork.artist,
    date: artwork.date,
    department: artwork.department,
    note,
  });
  return data;
}

export async function updateCollectionArtwork(collectionId, metObjectId, { note }) {
  const { data } = await http.patch(`/collections/${collectionId}/items/${metObjectId}`, { note });
  return data;
}

export async function removeArtworkFromCollection(collectionId, metObjectId) {
  const { data } = await http.delete(`/collections/${collectionId}/items/${metObjectId}`);
  return data;
}

export async function moveArtworkToCollection(sourceId, metObjectId, targetCollectionId) {
  const { data } = await http.post(`/collections/${sourceId}/items/${metObjectId}/move`, {
    targetCollectionId,
  });
  return data;
}

export async function toggleCollectionLike(id) {
  const { data } = await http.post(`/collections/${id}/like`);
  return data;
}
