// API calls for Editorial Publishing Studio (/api/publications).
import http from './http.js';

export async function createPublication({ exhibitionId, template = 'luxury-editorial', title, subtitle, issueNumber }) {
  const { data } = await http.post('/publications', {
    exhibitionId,
    template,
    ...(title ? { title } : {}),
    ...(subtitle ? { subtitle } : {}),
    ...(issueNumber ? { issueNumber } : {}),
  });
  return data;
}

export async function getMyPublications({ signal } = {}) {
  const { data } = await http.get('/publications/mine', { signal });
  return data.items;
}

export async function getPublicPublicationsByCurator(username, { signal } = {}) {
  const { data } = await http.get(`/publications/curator/${encodeURIComponent(username)}`, {
    signal,
  });
  return data.items;
}

export async function getPublication(id, { signal } = {}) {
  const { data } = await http.get(`/publications/${id}`, { signal });
  return data;
}

export async function updatePublication(id, changes) {
  const { data } = await http.patch(`/publications/${id}`, changes);
  return data.publication;
}

export async function deletePublication(id) {
  await http.delete(`/publications/${id}`);
}

export async function assistPublication(id, { mode, itemKey, tone = 'editorial' }) {
  const { data } = await http.post(`/publications/${id}/assist`, {
    mode,
    ...(itemKey ? { itemKey } : {}),
    tone,
  });
  return data;
}

export async function recomposePublication(id, { template, includedItemKeys } = {}) {
  const { data } = await http.post(`/publications/${id}/recompose`, {
    ...(template ? { template } : {}),
    ...(includedItemKeys ? { includedItemKeys } : {}),
  });
  return data;
}
