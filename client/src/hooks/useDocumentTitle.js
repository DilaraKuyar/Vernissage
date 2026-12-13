// Sets the browser tab's title for the page: useDocumentTitle('Profile') -> "Profile · Vernissage".
// '' gives just "Vernissage" (the home page). null changes nothing: a wrapper passes null while a child
// that sets its own title is on screen, so only one component sets it at a time (otherwise the order of
// their effects decides, and React's StrictMode runs a new child's effects again after its parent's).
import { useEffect } from 'react';

export const SITE_NAME = 'Vernissage';

export function pageTitle(title) {
  return title ? `${title} · ${SITE_NAME}` : SITE_NAME;
}

export function useDocumentTitle(title) {
  useEffect(() => {
    if (title !== null) document.title = pageTitle(title);
  }, [title]);
}
