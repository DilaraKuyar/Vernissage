// API calls for the Met collection (/api/collection) and two small helpers used by my components.
import http, { API_URL, getApiError, isCanceled } from './http.js';

// The server gives image paths like "/api/collection/image/123?size=small".
// The backend is on another address (Render), so we add the backend's origin in front.
export function apiAssetUrl(path) {
  if (!path || !path.startsWith('/api/')) return path || '';
  return new URL(path, API_URL).toString();
}

// Gets a readable error message from an axios error
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  // A request that got no answer at all (server down, no internet): say so instead of the
  // fallback, which could be misleading (ArtworkPage's fallback is "Artwork not found.")
  if (err?.isAxiosError && !err.response && !isCanceled(err)) {
    return getApiError(err).message;
  }
  if (err?.response?.data?.error?.code === 'UPSTREAM_ERROR') {
    return 'The museum is not responding right now. Please try again in a moment.';
  }
  return err?.response?.data?.error?.message || fallback;
}

// Returns [{ departmentId, displayName }]
export async function getDepartments() {
  const { data } = await http.get('/collection/departments');
  return data.items;
}

// Returns { items: ArtworkSummary[], total, page, limit } (+ incomplete, unavailableCount).
// isHighlight: only the Met's highlights (its selection of important works)
export async function searchCollection(
  { q, departmentId, isHighlight = false, page = 1, limit = 20 },
  { signal } = {}
) {
  const params = { q, page, limit };
  if (departmentId) params.departmentId = departmentId;
  if (isHighlight) params.isHighlight = true;
  const { data } = await http.get('/collection/search', { params, signal });
  return data;
}

// Returns all fields of one artwork
export async function getArtwork(metObjectId) {
  const { data } = await http.get(`/collection/objects/${metObjectId}`);
  return data;
}

export function metImageUrl(metObjectId, size = 'small') {
  return apiAssetUrl(`/api/collection/image/${metObjectId}?size=${size}`);
}
