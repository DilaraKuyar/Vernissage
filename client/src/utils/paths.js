// Addresses of pages that are built from data, so every link to them is written the same way.

// The public page of a curator: /curators/<username>
export function curatorPath(username) {
  return `/curators/${encodeURIComponent(username)}`;
}
