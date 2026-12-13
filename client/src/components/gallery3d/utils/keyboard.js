// Lets the gallery's window-wide key handlers ignore keys typed into form fields elsewhere on the page.
export function isTypingTarget(event) {
  const element = event.target;
  if (!element || !element.tagName) return false;
  const tag = element.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || element.isContentEditable;
}
