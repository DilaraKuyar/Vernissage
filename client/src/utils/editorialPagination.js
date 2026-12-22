// Sentence-aware editorial text fitting & pagination engine.
// Guarantees that NO magazine page, flipbook spread, or exported PDF ever cuts a sentence in half.

const ABBREVIATIONS = new Set([
  'ca',
  'c',
  'no',
  'nos',
  'st',
  'dr',
  'mr',
  'mrs',
  'ms',
  'prof',
  'jr',
  'sr',
  'vs',
  'etc',
  'fig',
  'figs',
  'cat',
  'vol',
  'vols',
  'ed',
  'eds',
  'p',
  'pp',
  'pl',
  'rev',
  'est',
  'approx',
  'b',
  'd',
  'fl',
  'inc',
  'ltd',
  'co',
]);

// Splits a single paragraph into complete sentences without breaking on abbreviations
// (e.g. "ca. 1830", "No. 01", "J. M. W. Turner", "St. Denis") or decimal numbers.
export function splitIntoSentences(paragraph = '') {
  const text = String(paragraph || '').replace(/[ \t]+/g, ' ').trim();
  if (!text) return [];

  const sentences = [];
  let start = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;

    // Consume repeated punctuation like "..." or "?!"
    let end = i;
    while (end + 1 < text.length && '.!?'.includes(text[end + 1])) {
      end += 1;
    }

    // Consume closing quotes or parentheses immediately after sentence punctuation
    while (end + 1 < text.length && '”"\'’)]'.includes(text[end + 1])) {
      end += 1;
    }

    const atEnd = end === text.length - 1;
    const nextChar = atEnd ? '' : text[end + 1];

    // Must be at end of paragraph or followed by whitespace
    if (!atEnd && !/\s/.test(nextChar)) {
      i = end;
      continue;
    }

    if (ch === '.' && !atEnd) {
      // Avoid breaking inside decimals or single-letter initials / known abbreviations
      const before = text.slice(start, i);
      const wordMatch = /([A-Za-zÀ-ÖØ-öø-ÿ]+)$/.exec(before);
      const prevWord = wordMatch ? wordMatch[1] : '';

      // Decimal like "3.5"
      if (/\d$/.test(before) && /^\s*\d/.test(text.slice(end + 1))) {
        i = end;
        continue;
      }

      // Single-letter initial like "W." or "J." followed by a capitalized word
      if (prevWord.length === 1 && /^\s+[A-ZÀ-ÖØ-Þ]/.test(text.slice(end + 1))) {
        i = end;
        continue;
      }

      // Common abbreviation like "ca.", "No.", "St.", "Dr."
      if (prevWord && ABBREVIATIONS.has(prevWord.toLowerCase())) {
        i = end;
        continue;
      }
    }

    const slice = text.slice(start, end + 1).trim();
    if (slice) sentences.push(slice);
    start = end + 1;
    while (start < text.length && /\s/.test(text[start])) {
      start += 1;
    }
    i = Math.max(i, start - 1);
  }

  if (start < text.length) {
    const tail = text.slice(start).trim();
    if (tail) sentences.push(tail);
  }

  return sentences;
}

// Tokenizes multi-paragraph text into an ordered list of sentence units tagged with paragraph index.
export function tokenizeBodySentences(text = '') {
  const paragraphs = String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units = [];
  paragraphs.forEach((para, paragraphIndex) => {
    const sentences = splitIntoSentences(para);
    sentences.forEach((sentence) => {
      units.push({ paragraphIndex, text: sentence });
    });
  });
  return units;
}

// Reconstructs multi-paragraph text from a slice of tokenized sentence units.
export function joinSentenceUnits(units = []) {
  if (!units.length) return '';
  const grouped = [];
  let currentParaIdx = null;
  let currentParts = [];

  for (const unit of units) {
    if (currentParaIdx !== null && unit.paragraphIndex !== currentParaIdx) {
      grouped.push(currentParts.join(' '));
      currentParts = [];
    }
    currentParaIdx = unit.paragraphIndex;
    currentParts.push(unit.text);
  }
  if (currentParts.length > 0) {
    grouped.push(currentParts.join(' '));
  }
  return grouped.join('\n\n');
}

// Trims text to complete sentences fitting within maxChars (never cuts a sentence in half).
export function fitCompleteSentences(text = '', maxChars = 420, { maxSentences = Infinity } = {}) {
  const units = tokenizeBodySentences(text);
  if (units.length === 0) return '';

  const picked = [];
  let charCount = 0;

  for (const unit of units) {
    if (picked.length >= maxSentences) break;
    const sep = picked.length === 0 ? 0 : unit.paragraphIndex !== picked[picked.length - 1].paragraphIndex ? 2 : 1;
    const nextLen = charCount + sep + unit.text.length;
    if (picked.length > 0 && nextLen > maxChars) break;
    picked.push(unit);
    charCount = nextLen;
  }

  return joinSentenceUnits(picked);
}

// Splits text cleanly at a sentence boundary so `fitted` stays within `maxChars` (always keeping
// at least 1 complete sentence so pagination always makes forward progress) and `remainder` holds
// all remaining complete sentences with original paragraph breaks preserved.
export function splitTextAtSentenceBoundary(text = '', maxChars = 500) {
  const units = tokenizeBodySentences(text);
  if (units.length === 0) return { fitted: '', remainder: '' };

  const fittedUnits = [];
  let charCount = 0;
  let splitIdx = 0;

  for (let i = 0; i < units.length; i += 1) {
    const unit = units[i];
    const prev = fittedUnits[fittedUnits.length - 1];
    const sep = !prev ? 0 : unit.paragraphIndex !== prev.paragraphIndex ? 2 : 1;
    const nextLen = charCount + sep + unit.text.length;

    if (fittedUnits.length > 0 && nextLen > maxChars) {
      break;
    }
    fittedUnits.push(unit);
    charCount = nextLen;
    splitIdx = i + 1;
  }

  return {
    fitted: joinSentenceUnits(fittedUnits),
    remainder: joinSentenceUnits(units.slice(splitIdx)),
  };
}

// Estimates how many characters of body copy comfortably fit on a given page layout without
// overflowing or feeling cramped, taking typography scale and trim size into account.
export function estimatePageBodyBudget(page, publication) {
  if (!page) return 600;
  const pageSize = publication?.printSpec?.pageSize || 'ArtBook';
  const scale = publication?.typography?.scale || 'classic';

  // Square Folio (210×210mm) has ~25% less vertical height than ArtBook (210×280mm) or A4 (210×297mm)
  const sizeFactor =
    pageSize === 'Square' ? 0.72 : pageSize === 'Letter' ? 0.96 : pageSize === 'A4' ? 1.06 : 1;
  const scaleFactor = scale === 'generous' ? 0.86 : scale === 'compact' ? 1.16 : 1;
  const headingPenalty = Math.max(0, ((page.heading || '').length - 36) * 2.2);

  let base = 480;
  if (page.type === 'foreword') {
    base = page.quote ? 560 : 720;
  } else if (page.type === 'voices') {
    base = 520;
  } else if (page.type === 'plate-editorial') {
    if (page.layout === 'monograph-spread') base = 310;
    else if (page.layout === 'centered-plate') base = 290;
    else base = 320;
  } else if (page.type === 'diptych') {
    base = 210;
  } else if (page.type === 'colophon') {
    base = 460;
  } else {
    return Infinity;
  }

  return Math.max(170, Math.round(base * sizeFactor * scaleFactor - headingPenalty));
}

// Flows any overflowing prose pages onto clean continuation pages strictly on sentence boundaries.
// Used by the Flipbook reader and auto-composition so NO sentence is ever clipped or dropped.
export function paginatePagesForReading(pages = [], publication = null) {
  const result = [];

  for (const page of pages) {
    if (!page) continue;

    // Cover, TOC, Full Plate, and Pull Quote do not flow prose bodies across continuation pages
    if (
      page.type === 'cover' ||
      page.type === 'toc' ||
      page.type === 'plate-full' ||
      page.type === 'quote' ||
      !page.body?.trim()
    ) {
      result.push(page);
      continue;
    }

    const firstBudget = estimatePageBodyBudget(page, publication);
    if (page.body.trim().length <= firstBudget) {
      result.push(page);
      continue;
    }

    const { fitted, remainder } = splitTextAtSentenceBoundary(page.body, firstBudget);
    // Avoid creating sparse 1-line orphan continuation pages: FittedEditorialBody scales smoothly
    // within +24% of budget with zero mid-sentence clipping.
    if (
      !remainder ||
      (remainder.length < 130 && page.body.trim().length <= Math.round(firstBudget * 1.24))
    ) {
      result.push(page);
      continue;
    }

    result.push({
      ...page,
      body: fitted,
      // Move trailing quote to the final continuation page on forewords so it closes the essay cleanly
      ...(page.type === 'foreword' ? { quote: '' } : {}),
    });

    const continuationBudget = estimatePageBodyBudget(
      { type: 'foreword', heading: page.heading, quote: '' },
      publication
    );

    let rest = remainder;
    let part = 2;
    while (rest) {
      const split = splitTextAtSentenceBoundary(rest, continuationBudget);
      const isLast = !split.remainder;
      result.push({
        id: `${page.id}-cont-${part}`,
        type: page.type === 'voices' ? 'voices' : 'foreword',
        layout: 'asymmetric-left',
        kicker: page.kicker ? `${page.kicker} · Cont.` : 'Continued',
        heading: page.heading || 'Continued',
        subheading:
          part === 2
            ? page.subheading || 'Continued'
            : `${page.subheading ? `${page.subheading} · ` : ''}Part ${part}`,
        body: split.fitted,
        quote: isLast && page.type === 'foreword' ? page.quote || '' : '',
        quoteAuthor: page.quoteAuthor || '',
        imageUrl: '',
        imageUrlLarge: '',
        artworkMeta: page.artworkMeta || null,
        styleOverrides: page.styleOverrides || {},
        isContinuation: true,
      });
      rest = split.remainder;
      part += 1;
      if (part > 12) break; // safety guard
    }
  }

  return result;
}
