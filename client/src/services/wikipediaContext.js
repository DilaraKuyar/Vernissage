// Browser-side Wikidata + Wikipedia API helper with localStorage caching.
// Priority order:
//   1) Extract Q-ID from objectWikidata_URL (and artistWikidata_URL) -> Wikidata wbgetentities
//      (props=sitelinks, sitefilter=enwiki, origin=*) to get exact English Wikipedia titles.
//   2) If no Wikidata sitelink exists, search Wikipedia Search API (origin=*) with cleaned
//      artwork title + artist name (falling back to artist, period, or movement/style context).
//   3) Fetch both REST /page/summary/{TITLE} and MediaWiki exintro plain-text intro so:
//      - `summary` gives a crisp 2-sentence (~250 char) note for image+text plates.
//      - `extendedSummary` gives a rich 2-paragraph (4-6 complete sentences, ~620 char) essay
//        combining artwork + artist Wikipedia prose for full dedicated text pages.
//   4) Cache results in localStorage (v2).
import { fitCompleteSentences } from '../utils/editorialPagination.js';
import { splitEditorialTitle } from '../utils/editorialTemplates.js';

const STORAGE_PREFIX = 'vernissage:wiki:v2:';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days for found summaries
const EMPTY_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes for misses so transient offline errors recover quickly

export function extractWikidataId(url = '') {
  const match = /\/(Q\d+)(?:[/?#]|$)/i.exec(String(url));
  return match ? match[1].toUpperCase() : null;
}

function cleanArtistName(raw = '') {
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

function cacheKeyForArtwork(artwork) {
  const objectQid = extractWikidataId(artwork.objectWikidataUrl || artwork.objectWikidata_URL);
  const artistQid = extractWikidataId(artwork.artistWikidataUrl || artwork.artistWikidata_URL);
  if (objectQid || artistQid) return `qid:${objectQid || '-'}:${artistQid || '-'}`;
  const { displayTitle } = splitEditorialTitle(artwork.title);
  const artist = cleanArtistName(artwork.artist);
  const style = artwork.styleTitle || artwork.period || artwork.culture || '';
  return `q:${[displayTitle, artist, style].filter(Boolean).join('|').toLowerCase()}`;
}

function readLocalCache(key) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return undefined;
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      return undefined;
    }
    return parsed.value;
  } catch {
    return undefined;
  }
}

function writeLocalCache(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const ttl = value?.summary || value?.extendedSummary ? CACHE_TTL_MS : EMPTY_CACHE_TTL_MS;
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${key}`,
      JSON.stringify({ value, expiresAt: Date.now() + ttl })
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function resolveTitleFromWikidata(qid) {
  if (!qid) return null;
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
    qid
  )}&props=sitelinks&sitefilter=enwiki&format=json&origin=*`;
  const data = await fetchJsonSafe(url);
  return data?.entities?.[qid]?.sitelinks?.enwiki?.title || null;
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
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    clean
  )}&srlimit=5&format=json&origin=*`;
  const data = await fetchJsonSafe(url);
  const results = Array.isArray(data?.query?.search) ? data.query.search : [];
  const match =
    expectedTerms.length > 0
      ? results.find((item) => titleMatchesTarget(item?.title, expectedTerms))
      : results[0];
  return match?.title || null;
}

async function fetchFullIntroByTitle(title) {
  if (!title) return null;
  const cleanTitle = String(title).trim();
  const restUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    cleanTitle.replace(/\s+/g, '_')
  )}`;
  const introUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(
    cleanTitle
  )}&format=json&origin=*`;

  const [restData, introData] = await Promise.all([
    fetchJsonSafe(restUrl),
    fetchJsonSafe(introUrl),
  ]);

  if (restData?.type === 'disambiguation') return null;

  let longExtract = '';
  const pagesObj = introData?.query?.pages;
  if (pagesObj && typeof pagesObj === 'object') {
    const firstPage = Object.values(pagesObj)[0];
    if (firstPage && !firstPage.missing && firstPage.extract) {
      longExtract = String(firstPage.extract).trim();
    }
  }
  const shortExtract = restData?.extract ? String(restData.extract).trim() : '';
  const bestExtract = longExtract.length >= shortExtract.length ? longExtract : shortExtract;
  if (!bestExtract) return null;

  const summary = fitCompleteSentences(bestExtract, 250, { maxSentences: 2 });
  const extended = fitCompleteSentences(bestExtract, 540, { maxSentences: 5 });
  if (!summary || !/[.!?]["”'’)\]]*$/.test(summary)) return null;

  return {
    title: restData?.title || cleanTitle,
    summary,
    extended: extended && /[.!?]["”'’)\]]*$/.test(extended) ? extended : summary,
    url: restData?.content_urls?.desktop?.page || '',
  };
}

function normalizeCmp(str = '') {
  return String(str).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Fetches (or reads from localStorage cache) both a concise 2-sentence summary (~250 chars)
// and a fuller multi-sentence editorial essay (~520-680 chars) combining artwork + artist/movement context.
export async function fetchWikipediaSummaryForArtwork(artwork) {
  if (!artwork) return { summary: '', extendedSummary: '', artistSummary: '', url: '' };

  const key = cacheKeyForArtwork(artwork);
  const cached = readLocalCache(key);
  if (cached !== undefined) return cached;

  const objectQid = extractWikidataId(artwork.objectWikidataUrl || artwork.objectWikidata_URL);
  const artistQid = extractWikidataId(artwork.artistWikidataUrl || artwork.artistWikidata_URL);
  const { displayTitle } = splitEditorialTitle(artwork.title);
  const artist = cleanArtistName(artwork.artist);
  const artistSurname = artist
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .pop();
  const titleNorm =
    displayTitle !== 'Untitled'
      ? displayTitle
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
      : '';

  // 1) Resolve artwork & artist Wikipedia titles via Wikidata first
  let [objectTitle, artistTitle] = await Promise.all([
    objectQid ? resolveTitleFromWikidata(objectQid) : Promise.resolve(null),
    artistQid ? resolveTitleFromWikidata(artistQid) : Promise.resolve(null),
  ]);

  // 2) Fallback Wikipedia Search when Wikidata sitelinks are absent
  if (!objectTitle && artwork.source !== 'user') {
    const query = [displayTitle !== 'Untitled' ? displayTitle : '', artist]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (query) {
      objectTitle = await searchWikipediaTitle(query, [titleNorm, artistSurname].filter(Boolean));
    }
  }
  if (!artistTitle && artist && artwork.source !== 'user') {
    artistTitle = await searchWikipediaTitle(artist, artistSurname ? [artistSurname] : []);
  }

  // Fallback for style/period/culture/department context (helpful for user works or rare objects)
  let contextTitle = null;
  if (!objectTitle && !artistTitle) {
    const fallbackQuery =
      artwork.styleTitle || artwork.period || artwork.culture || artwork.department || '';
    if (fallbackQuery) {
      contextTitle = await searchWikipediaTitle(`${fallbackQuery} art`, []);
    }
  }

  const sameArticle =
    objectTitle && artistTitle && normalizeCmp(objectTitle) === normalizeCmp(artistTitle);

  const [primaryInfo, secondaryInfo] = await Promise.all([
    fetchFullIntroByTitle(objectTitle || artistTitle || contextTitle),
    !sameArticle && objectTitle && artistTitle
      ? fetchFullIntroByTitle(artistTitle)
      : Promise.resolve(null),
  ]);

  const summary = primaryInfo?.summary || secondaryInfo?.summary || '';
  const artistSummary =
    secondaryInfo?.summary || (!objectTitle && artistTitle ? primaryInfo?.summary || '' : '');

  // Combine artwork intro + artist bio when distinct so full dedicated text pages feel rich & complete
  const extendedParts = [];
  if (primaryInfo?.extended) extendedParts.push(primaryInfo.extended);
  if (
    secondaryInfo?.summary &&
    normalizeCmp(secondaryInfo.summary) !== normalizeCmp(primaryInfo?.summary || '') &&
    !normalizeCmp(primaryInfo?.extended || '').includes(normalizeCmp(secondaryInfo.summary).slice(0, 60))
  ) {
    extendedParts.push(secondaryInfo.summary);
  }
  const extendedSummary = fitCompleteSentences(extendedParts.join('\n\n'), 680, {
    maxSentences: 7,
  });

  const result = {
    summary,
    extendedSummary: extendedSummary || summary,
    artistSummary,
    url: primaryInfo?.url || secondaryInfo?.url || '',
  };
  writeLocalCache(key, result);
  return result;
}

// Enriches an array of artworks in parallel using localStorage-cached Wikipedia summaries.
export async function enrichArtworksWithWikipedia(artworks = []) {
  return Promise.all(
    artworks.map(async (work) => {
      const existingShort = work.summary || work.workSummary || work.artistSummary || '';
      const existingExtended = work.extendedSummary || '';
      if (existingShort && existingExtended && existingExtended.length >= 300) {
        writeLocalCache(cacheKeyForArtwork(work), {
          summary: existingShort,
          extendedSummary: existingExtended,
          artistSummary: work.artistSummary || '',
          url: work.sourceUrl || '',
        });
        return work;
      }
      const { summary, extendedSummary, artistSummary, url } =
        await fetchWikipediaSummaryForArtwork(work);
      return {
        ...work,
        summary: summary || existingShort,
        extendedSummary: extendedSummary || existingExtended || summary || existingShort,
        artistSummary: artistSummary || work.artistSummary || '',
        sourceUrl: work.sourceUrl || url,
      };
    })
  );
}
