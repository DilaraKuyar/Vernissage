// Grounded Art-Historical Context Service using official Wikidata + Wikipedia REST APIs.
// Free, zero API key, cached in memory, strict timeout, and strictly non-blocking:
// if Wikipedia/Wikidata cannot be reached, returns empty fields cleanly without failing the request.

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const TIMEOUT_MS = 3500;
const HEADERS = {
  'User-Agent': 'VernissageEditorialStudio/1.0 (https://github.com/DilaraKuyar/Vernissage)',
  Accept: 'application/json',
};

const summaryCache = new Map();

function readCache(key) {
  const entry = summaryCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    summaryCache.delete(key);
    return undefined;
  }
  return entry.value;
}

function writeCache(key, value) {
  if (summaryCache.size > 300) {
    const firstKey = summaryCache.keys().next().value;
    if (firstKey) summaryCache.delete(firstKey);
  }
  summaryCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

export function extractWikidataId(url = '') {
  const match = /\/(Q\d+)(?:[/?#]|$)/i.exec(String(url));
  return match ? match[1].toUpperCase() : null;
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
  )}&props=sitelinks&sitefilter=enwiki&format=json`;
  const data = await fetchJsonSafe(url);
  const title = data?.entities?.[qid]?.sitelinks?.enwiki?.title || null;
  return writeCache(cacheKey, title);
}

async function fetchWikipediaSummaryByTitle(title) {
  if (!title) return null;
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;
  const cacheKey = `wp:${cleanTitle.toLowerCase()}`;
  const cached = readCache(cacheKey);
  if (cached !== undefined) return cached;

  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    cleanTitle.replace(/\s+/g, '_')
  )}`;
  const data = await fetchJsonSafe(url);
  if (!data || data.type === 'disambiguation' || !data.extract) {
    return writeCache(cacheKey, null);
  }
  const value = {
    title: data.title || cleanTitle,
    extract: String(data.extract).trim(),
    url: data.content_urls?.desktop?.page || '',
  };
  return writeCache(cacheKey, value);
}

// Trims an encyclopedic summary to 2–3 crisp editorial sentences without cutting mid-sentence.
export function trimToEditorialSentences(text = '', maxSentences = 3, maxChars = 560) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const sentences = clean.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [clean];
  let out = '';
  for (let i = 0; i < Math.min(sentences.length, maxSentences); i += 1) {
    const candidate = (out + ' ' + sentences[i].trim()).trim();
    if (out && candidate.length > maxChars) break;
    out = candidate;
  }
  return out || clean.slice(0, maxChars);
}

// Fetches grounded Wikipedia art-historical context for an artwork and/or its artist.
export async function fetchArtworkHistoricalContext(artwork) {
  if (!artwork || artwork.source === 'user') {
    return { workSummary: '', artistSummary: '', sourceUrl: '' };
  }

  const objectQid = extractWikidataId(artwork.objectWikidataUrl);
  const artistQid = extractWikidataId(artwork.artistWikidataUrl);

  const [objectTitle, artistTitle] = await Promise.all([
    objectQid ? wikipediaTitleFromWikidata(objectQid) : Promise.resolve(null),
    artistQid ? wikipediaTitleFromWikidata(artistQid) : Promise.resolve(null),
  ]);

  const [workInfo, artistInfo] = await Promise.all([
    objectTitle ? fetchWikipediaSummaryByTitle(objectTitle) : Promise.resolve(null),
    artistTitle
      ? fetchWikipediaSummaryByTitle(artistTitle)
      : artwork.artist
        ? fetchWikipediaSummaryByTitle(artwork.artist)
        : Promise.resolve(null),
  ]);

  return {
    workSummary: workInfo ? trimToEditorialSentences(workInfo.extract, 3, 540) : '',
    artistSummary: artistInfo ? trimToEditorialSentences(artistInfo.extract, 2, 420) : '',
    sourceUrl: workInfo?.url || artistInfo?.url || '',
  };
}
