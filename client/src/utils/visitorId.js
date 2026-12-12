// Anonymous id for guests, so their artwork reactions can be changed later; made once and kept in localStorage.
export const VISITOR_ID_KEY = 'vernissage-visitor-id';

// Same rule as the server's reaction validator: 8 to 64 letters, digits, "_" or "-"
const VALID_ID = /^[A-Za-z0-9_-]{8,64}$/;

let memoryId = null; // used only when localStorage is blocked

// A random UUID v4. crypto.randomUUID only works on HTTPS or localhost, so on a phone that opens
// http://192.168... we build one from crypto.getRandomValues, which works everywhere.
function createId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getVisitorId() {
  try {
    const saved = localStorage.getItem(VISITOR_ID_KEY);
    if (saved && VALID_ID.test(saved)) return saved;
    const id = createId();
    localStorage.setItem(VISITOR_ID_KEY, id);
    return id;
  } catch {
    // Some private windows block localStorage: keep one id for this page visit
    memoryId ??= createId();
    return memoryId;
  }
}
