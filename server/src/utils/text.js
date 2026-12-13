// Turns the Met's text fields into plain text: some titles carry HTML, e.g. "Armor (<i>Dō-maru</i>)".

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const TAG = /<\/?[a-z][^<>]*>/gi; // only real tags, so a lone "<" or ">" in a title stays
const ENTITY = /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi;

function decodeEntity(match, code) {
  if (code[0] === '#') {
    const point =
      code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return Number.isInteger(point) && point > 0 && point <= 0x10ffff
      ? String.fromCodePoint(point)
      : match;
  }
  return NAMED_ENTITIES[code.toLowerCase()] ?? match;
}

// Removes tags, decodes entities and collapses the spaces left behind. Anything that is not a string is
// returned as it is.
export function stripHtml(value) {
  if (typeof value !== 'string') return value;
  return value.replace(TAG, '').replace(ENTITY, decodeEntity).replace(/\s+/g, ' ').trim();
}
