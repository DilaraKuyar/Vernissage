// Helpers that turn an ArtworkSummary (plan section 6) into display values: image URL, artist line and Met link.

const MET_OBJECT_PAGE = 'https://www.metmuseum.org/art/collection/search/';

export function isUserArtwork(artwork) {
  return artwork?.source === 'user';
}

// The API returns image paths like "/api/collection/image/436535?size=small". In production the backend
// lives on another host (Render), so those paths are prefixed with the origin of VITE_API_URL.
// Other URLs (absolute ones, or the dev-only "/met-images/..." proxy paths) are returned unchanged.
export function resolveImageUrl(url) {
  if (!url || !url.startsWith('/api/')) return url;
  const apiUrl = import.meta.env.VITE_API_URL;
  if (!apiUrl || !/^https?:\/\//.test(apiUrl)) return url;
  return new URL(url, apiUrl).toString();
}

// Text shown under the title: the painter, or "<username> · fotoğraftan üretildi" for a user's photo artwork.
export function getArtistLine(artwork) {
  if (isUserArtwork(artwork)) return `${artwork.artist} · fotoğraftan üretildi`;
  return artwork?.artist || 'Bilinmeyen sanatçı';
}

// Link to the artwork's page on metmuseum.org; null for user artworks (they have no Met page).
export function getMetUrl(artwork) {
  if (isUserArtwork(artwork)) return null;
  if (artwork?.objectURL) return artwork.objectURL;
  return artwork?.metObjectId ? `${MET_OBJECT_PAGE}${artwork.metObjectId}` : null;
}
