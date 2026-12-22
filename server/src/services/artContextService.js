// Grounded Wikipedia + Wikidata Art Context Service (zero WikiArt, zero hallucination).
// Priority order:
//   1) Extract Q-ID from Met's objectWikidata_URL (fallback: artistWikidata_URL) and resolve exact
//      enwiki title via Wikidata API (wbgetentities, props=sitelinks, sitefilter=enwiki, origin=*).
//   2) If no Wikidata sitelink exists, search Wikipedia Search API (origin=*) with cleaned
//      artwork title + artist name.
//   3) Fetch summary from https://en.wikipedia.org/api/rest_v1/page/summary/{TITLE} and trim
//      strictly to the first 2 complete sentences (~250 chars), NEVER cutting mid-sentence.

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const TIMEOUT_MS = 4500;
const HEADERS = {
  'User-Agent': 'VernissageEditorialStudio/1.0 (https://github.com/DilaraKuyar/Vernissage)',
  Accept: 'application/json',
};

const cache = new Map();

function readCache(key) {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function writeCache(key, value) {
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

export function extractWikidataId(url = '') {
  const match = /\/(Q\d+)(?:[/?#]|$)/i.exec(String(url));
  return match ? match[1].toUpperCase() : null;
}

// Removes all (...) parentheticals and everything from ", from " onward.
export function cleanEditorialTitle(rawTitle = '') {
  let text = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!text) return 'Untitled';
  text = text.replace(/,\s*from\s+.*$/i, '').trim();
  text = text.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  text = text.replace(/[,;:\s]+$/, '').trim();
  return text || 'Untitled';
}

export function cleanArtistName(raw = '') {
  return String(raw || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(
      /^(?:attributed to|workshop of|school of|follower of|circle of|after|manner of|studio of)\s+/i,
      ''
    )
    .replace(/,.*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const ABBREVIATIONS = new Set([
  'ca', 'c', 'no', 'nos', 'st', 'dr', 'mr', 'mrs', 'ms', 'prof', 'jr', 'sr',
  'vs', 'etc', 'fig', 'cat', 'vol', 'ed', 'p', 'pp', 'fl', 'b', 'd',
]);

export function splitCompleteSentences(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = [];
  let start = 0;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;
    let end = i;
    while (end + 1 < clean.length && '.!?'.includes(clean[end + 1])) end += 1;
    while (end + 1 < clean.length && '”"\'’)]'.includes(clean[end + 1])) end += 1;

    const atEnd = end === clean.length - 1;
    if (!atEnd && !/\s/.test(clean[end + 1])) {
      i = end;
      continue;
    }

    if (ch === '.' && !atEnd) {
      const before = clean.slice(start, i);
      const m = /([A-Za-zÀ-ÖØ-öø-ÿ]+)$/.exec(before);
      const prev = m ? m[1] : '';
      if (/\d$/.test(before) && /^\s*\d/.test(clean.slice(end + 1))) {
        i = end;
        continue;
      }
      if (prev.length === 1 && /^\s+[A-ZÀ-ÖØ-Þ]/.test(clean.slice(end + 1))) {
        i = end;
        continue;
      }
      if (prev && ABBREVIATIONS.has(prev.toLowerCase())) {
        i = end;
        continue;
      }
    }

    const s = clean.slice(start, end + 1).trim();
    if (s) sentences.push(s);
    start = end + 1;
    while (start < clean.length && /\s/.test(clean[start])) start += 1;
    i = Math.max(i, start - 1);
  }

  if (start < clean.length) {
    const tail = clean.slice(start).trim();
    if (tail) sentences.push(tail);
  }
  return sentences;
}

// Trims a Wikipedia summary to the first 1-2 complete sentences (~250 chars), ALWAYS ending on
// terminal punctuation ('.', '!', '?') and NEVER cutting a sentence in half.
export function trimToEditorialSentences(text = '', maxSentences = 2, maxChars = 250) {
  const sentences = splitCompleteSentences(text).filter((s) => /[.!?]["”'’)\]]*$/.test(s));
  if (sentences.length === 0) return '';

  let out = '';
  for (let i = 0; i < Math.min(sentences.length, maxSentences); i += 1) {
    const candidate = (out + ' ' + sentences[i]).trim();
    if (out && candidate.length > maxChars) break;
    out = candidate;
  }
  return out || sentences[0];
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function wikipediaTitleFromWikidata(qid) {
  if (!qid) return null;
  const cacheKey = `wd:${qid}`;
  const cached = readCache(cacheKey);
  if (cached !== undefined) return cached;

  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
    qid
  )}&props=sitelinks&sitefilter=enwiki&format=json&origin=*`;
  const data = await fetchJsonSafe(url);
  const title = data?.entities?.[qid]?.sitelinks?.enwiki?.title || null;
  return writeCache(cacheKey, title);
}

function titleMatchesTarget(candidateTitle, expectedTerms = []) {
  const norm = String(candidateTitle || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return expectedTerms.some((term) => term.length >= 3 && norm.includes(term));
}

async function searchWikipediaTitle(query, expectedTerms = []) {
  const clean = String(query || '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  const cacheKey = `wp:search:${clean.toLowerCase()}:${expectedTerms.join(',')}`;
  const cached = readCache(cacheKey);
  if (cached !== undefined) return cached;

  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    clean
  )}&srlimit=5&format=json&origin=*`;
  const data = await fetchJsonSafe(url);
  const results = Array.isArray(data?.query?.search) ? data.query.search : [];
  const match =
    expectedTerms.length > 0
      ? results.find((item) => titleMatchesTarget(item?.title, expectedTerms))
      : results[0];
  return writeCache(cacheKey, match?.title || null);
}

async function fetchWikipediaSummaryByTitle(title) {
  if (!title) return null;
  const cleanTitle = String(title).trim();
  if (!cleanTitle) return null;
  const cacheKey = `wp:summary:v2:${cleanTitle.toLowerCase()}`;
  const cached = readCache(cacheKey);
  if (cached !== undefined) return cached;

  const restUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    cleanTitle.replace(/\s+/g, '_')
  )}`;
  const introUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(
    cleanTitle
  )}&format=json&origin=*`;

  const [data, introData] = await Promise.all([
    fetchJsonSafe(restUrl),
    fetchJsonSafe(introUrl),
  ]);

  if (data?.type === 'disambiguation') {
    return writeCache(cacheKey, null);
  }

  let longExtract = '';
  const pagesObj = introData?.query?.pages;
  if (pagesObj && typeof pagesObj === 'object') {
    const firstPage = Object.values(pagesObj)[0];
    if (firstPage && !firstPage.missing && firstPage.extract) {
      longExtract = String(firstPage.extract).trim();
    }
  }
  const shortExtract = data?.extract ? String(data.extract).trim() : '';
  const bestExtract = longExtract.length >= shortExtract.length ? longExtract : shortExtract;
  if (!bestExtract) {
    return writeCache(cacheKey, null);
  }

  return writeCache(cacheKey, {
    title: data?.title || cleanTitle,
    extract: bestExtract,
    url: data?.content_urls?.desktop?.page || '',
  });
}

function normCmp(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Fetches grounded Wikipedia summary + extended full-page essay following Wikidata -> Search priority.
export async function fetchArtworkHistoricalContext(artwork) {
  if (!artwork) {
    return {
      summary: '',
      extendedSummary: '',
      workSummary: '',
      artistSummary: '',
      sourceName: '',
      sourceUrl: '',
    };
  }

  const objectQid = extractWikidataId(artwork.objectWikidataUrl);
  const artistQid = extractWikidataId(artwork.artistWikidataUrl);
  const cleanTitle = cleanEditorialTitle(artwork.title);
  const cleanArtist = cleanArtistName(artwork.artist);
  const artistSurname = cleanArtist
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .pop();
  const titleNorm =
    cleanTitle !== 'Untitled'
      ? cleanTitle
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
      : '';

  let [objectTitle, artistTitle] = await Promise.all([
    objectQid ? wikipediaTitleFromWikidata(objectQid) : Promise.resolve(null),
    artistQid ? wikipediaTitleFromWikidata(artistQid) : Promise.resolve(null),
  ]);

  let matchedBy = objectTitle ? 'object' : artistTitle ? 'artist' : '';

  if (!objectTitle && artwork.source !== 'user') {
    const searchQuery = [cleanTitle !== 'Untitled' ? cleanTitle : '', cleanArtist]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (searchQuery) {
      objectTitle = await searchWikipediaTitle(
        searchQuery,
        [titleNorm, artistSurname].filter(Boolean)
      );
      if (objectTitle && !matchedBy) matchedBy = 'search';
    }
  }
  if (!artistTitle && cleanArtist && artwork.source !== 'user') {
    artistTitle = await searchWikipediaTitle(
      cleanArtist,
      artistSurname ? [artistSurname] : []
    );
    if (artistTitle && !matchedBy) matchedBy = 'artist';
  }

  let contextTitle = null;
  if (!objectTitle && !artistTitle) {
    const fallbackQuery =
      artwork.styleTitle || artwork.period || artwork.culture || artwork.department || '';
    if (fallbackQuery) {
      contextTitle = await searchWikipediaTitle(`${fallbackQuery} art`, []);
      if (contextTitle) matchedBy = 'search';
    }
  }

  const sameArticle =
    objectTitle && artistTitle && normCmp(objectTitle) === normCmp(artistTitle);

  const [primaryInfo, secondaryInfo] = await Promise.all([
    fetchWikipediaSummaryByTitle(objectTitle || artistTitle || contextTitle),
    !sameArticle && objectTitle && artistTitle
      ? fetchWikipediaSummaryByTitle(artistTitle)
      : Promise.resolve(null),
  ]);

  const primaryShort = primaryInfo ? trimToEditorialSentences(primaryInfo.extract, 2, 250) : '';
  const primaryLong = primaryInfo ? trimToEditorialSentences(primaryInfo.extract, 5, 540) : '';
  const secondaryShort = secondaryInfo
    ? trimToEditorialSentences(secondaryInfo.extract, 2, 240)
    : '';

  const summary = primaryShort || secondaryShort;
  const extendedParts = [];
  if (primaryLong) extendedParts.push(primaryLong);
  if (
    secondaryShort &&
    normCmp(secondaryShort) !== normCmp(primaryShort) &&
    !normCmp(primaryLong).includes(normCmp(secondaryShort).slice(0, 60))
  ) {
    extendedParts.push(secondaryShort);
  }
  const extendedSummary = extendedParts.join('\n\n') || summary;

  return {
    summary,
    extendedSummary,
    workSummary: objectTitle ? primaryShort : '',
    artistSummary: secondaryShort || (!objectTitle && artistTitle ? primaryShort : ''),
    sourceName: summary ? (matchedBy === 'search' ? 'Wikipedia' : 'Wikidata · Wikipedia') : '',
    sourceUrl: primaryInfo?.url || secondaryInfo?.url || '',
  };
}
