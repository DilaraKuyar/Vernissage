// Everything that talks to the Met Collection API.
// Base URL: https://collectionapi.metmuseum.org/public/collection
// - /v1/departments: cached 24 hours
// - /v1.1/search with offset and limit: cached 1 hour (the old /v1/search is closed)
// - /v1/objects/<id>: first look in our Artwork collection, max 5 requests at the same time, 8 s timeout
// - artworks that are not public domain or have no image are skipped, and remembered as usable: false
//   in the Artwork collection, so we ask the Met about them again only after UNUSABLE_RECHECK_MS
// - if the Met does not answer we throw 502 UPSTREAM_ERROR
// - a 403 means the Met's firewall is blocking our IP (it does this for about 20 minutes after too
//   many requests). Then we send NO requests for BLOCK_MS, only answer from our caches, and throw
//   503 UPSTREAM_BLOCKED for anything that would need the Met.
import { Artwork } from '../models/Artwork.js';
import { ApiError } from '../utils/ApiError.js';
import { stripHtml } from '../utils/text.js';
import { departmentsCache, imageCache, searchCache } from './cache.js';

const BASE_URL = 'https://collectionapi.metmuseum.org/public/collection';
const TIMEOUT_MS = 8000;
const IMAGE_TIMEOUT_MS = 15000; // big images can take longer
// The Met's servers sometimes block requests that are not from a browser, so we send a User-Agent
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; Vernissage/1.0; student project)' };
const MAX_CONCURRENT = 5;
const MIN_GAP_MS = 120; // small pause between requests, so the Met does not think we are a bot
const RETRY_DELAY_MS = 1500;
const BLOCK_MS = 60 * 1000; // how long we stay away from the Met after a 403
const UNUSABLE_RECHECK_MS = 30 * 24 * 60 * 60 * 1000; // an artwork can become public domain later
function isAllowedImageHost(hostname) {
  return hostname === 'metmuseum.org' || hostname.endsWith('.metmuseum.org');
}

// ---------- Limit: max 5 Met requests at the same time ----------

let active = 0;
const queue = [];
let nextStartAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withLimit(task) {
  if (active >= MAX_CONCURRENT) {
    await new Promise((resolve) => queue.push(resolve));
  }
  active += 1;
  // Space out the starts of the requests a little
  const now = Date.now();
  const waitMs = Math.max(0, nextStartAt - now);
  nextStartAt = Math.max(now, nextStartAt) + MIN_GAP_MS;
  if (waitMs > 0) await sleep(waitMs);
  try {
    return await task();
  } finally {
    active -= 1;
    const next = queue.shift();
    if (next) next();
  }
}

function upstreamError(message = 'The Met Museum API is not responding') {
  return new ApiError(502, 'UPSTREAM_ERROR', message);
}

// ---------- Block: after a 403 we leave the Met alone for a while ----------

let blockedUntil = 0;

export function isMetBlocked() {
  return Date.now() < blockedUntil;
}

function blockedError() {
  return new ApiError(
    503,
    'UPSTREAM_BLOCKED',
    'The Met is limiting requests right now. Please try again in a minute.'
  );
}

function isBlockedError(err) {
  return err instanceof ApiError && err.code === 'UPSTREAM_BLOCKED';
}

// Called on every 403. Trying again at once would only make the firewall's block longer.
function startBlock(url) {
  if (!isMetBlocked()) {
    console.warn(
      `[metService] the Met answered 403 (${url}); no requests for ${BLOCK_MS / 1000} s`
    );
  }
  blockedUntil = Date.now() + BLOCK_MS;
}

// Runs one request to the Met through the limit above, unless we are blocked.
// The block is checked again when the request's turn comes, because it may have waited in the queue.
function metFetch(url, options) {
  if (isMetBlocked()) return Promise.reject(blockedError());
  return withLimit(() => {
    if (isMetBlocked()) throw blockedError();
    return fetch(url, options);
  });
}

// Returns null for 404, throws 503 when the Met blocks us (403) and 502 for every other problem.
// For 429 ("too many requests") and server errors we wait a bit and try one more time.
async function fetchJson(url, retried = false) {
  let response;
  try {
    response = await metFetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    if (isBlockedError(err)) throw err;
    console.error('[metService] request failed:', url, err.cause?.code || err.name);
    throw upstreamError();
  }
  if (response.status === 404) return null;
  if (response.status === 403) {
    startBlock(url);
    throw blockedError();
  }
  if (!response.ok) {
    const canRetry = response.status === 429 || response.status >= 500;
    if (canRetry && !retried) {
      await sleep(RETRY_DELAY_MS);
      return fetchJson(url, true);
    }
    console.error('[metService] bad status:', url, response.status);
    throw upstreamError(`The Met Museum API returned ${response.status}`);
  }
  try {
    return await response.json();
  } catch {
    throw upstreamError('The Met Museum API returned invalid data');
  }
}

// ---------- Departments ----------

export async function getDepartments() {
  return departmentsCache.wrap('departments', async () => {
    const data = await fetchJson(`${BASE_URL}/v1/departments`);
    if (!data?.departments) throw upstreamError();
    return data.departments.map((d) => ({
      departmentId: d.departmentId,
      displayName: d.displayName,
    }));
  });
}

// ---------- One artwork ----------

function toArtwork(raw) {
  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .map((t) => stripHtml(t?.term || ''))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  return {
    metObjectId: raw.objectID,
    title: stripHtml(raw.title || '') || 'Untitled',
    artist: stripHtml(raw.artistDisplayName || ''),
    artistBio: stripHtml(raw.artistDisplayBio || ''),
    date: stripHtml(raw.objectDate || ''),
    period: stripHtml(raw.period || ''),
    medium: stripHtml(raw.medium || ''),
    dimensions: stripHtml(raw.dimensions || ''),
    department: stripHtml(raw.department || ''),
    departmentId: null,
    culture: stripHtml(raw.culture || ''),
    creditLine: stripHtml(raw.creditLine || ''),
    tags,
    artistWikidataUrl: raw.artistWikidata_URL || '',
    objectWikidataUrl: raw.objectWikidata_URL || '',
    imageSmall: raw.primaryImageSmall || '',
    imageLarge: raw.primaryImage || raw.primaryImageSmall || '',
    objectURL: raw.objectURL || '',
    isPublicDomain: Boolean(raw.isPublicDomain),
    fetchedAt: new Date(),
    enrichedAt: new Date(),
    usable: true,
  };
}

// Lazily upgrades legacy cached Met artworks that were stored before rich editorial fields existed.
// Never throws if the Met API is rate-limiting or unavailable.
export async function enrichCachedArtwork(artwork) {
  if (!artwork || artwork.enrichedAt || !artwork.metObjectId) return artwork;
  try {
    const raw = await fetchJson(`${BASE_URL}/v1/objects/${artwork.metObjectId}`);
    if (!isUsable(raw)) return artwork;
    return await Artwork.findOneAndUpdate(
      { metObjectId: artwork.metObjectId },
      toArtwork(raw),
      { returnDocument: 'after' }
    );
  } catch {
    return artwork;
  }
}

function isUsable(raw) {
  return raw && raw.isPublicDomain === true && Boolean(raw.primaryImageSmall);
}

const inFlight = new Map(); // only one request at a time for the same artwork

function isRecent(artwork, maxAgeMs) {
  return Date.now() - new Date(artwork.fetchedAt).getTime() < maxAgeMs;
}

// Returns the artwork, or null if we can't use it (not found / not public domain / no image).
async function findObject(metObjectId) {
  const cached = await Artwork.findOne({ metObjectId });
  if (cached && cached.usable !== false) return cached;
  // We already know we can't use it: no need to ask the Met
  if (cached && isRecent(cached, UNUSABLE_RECHECK_MS)) return null;

  if (inFlight.has(metObjectId)) return inFlight.get(metObjectId);

  const promise = (async () => {
    const raw = await fetchJson(`${BASE_URL}/v1/objects/${metObjectId}`);
    if (!isUsable(raw)) {
      // Not found, copyrighted or without an image: we keep only this mark, none of its details
      await Artwork.updateOne(
        { metObjectId },
        {
          $set: {
            usable: false,
            isPublicDomain: Boolean(raw?.isPublicDomain),
            fetchedAt: new Date(),
          },
        },
        { upsert: true }
      );
      return null;
    }
    return Artwork.findOneAndUpdate({ metObjectId }, toArtwork(raw), {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    });
  })();

  inFlight.set(metObjectId, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(metObjectId);
  }
}

export async function getObject(metObjectId) {
  const artwork = await findObject(metObjectId);
  if (!artwork) {
    throw new ApiError(404, 'NOT_FOUND', 'Artwork not found or not available in the public domain');
  }
  return artwork;
}

// Gets many artworks and keeps the order. Artworks we can't use (not public domain, no image) are
// skipped; artworks we couldn't LOAD (Met blocked us or failed) are counted in `unavailable`.
async function loadObjects(metObjectIds) {
  const unique = [...new Set(metObjectIds)];
  const errors = [];
  const results = await Promise.all(
    unique.map((id) =>
      findObject(id).catch((err) => {
        errors.push(err);
        return null;
      })
    )
  );
  return {
    artworks: results.filter(Boolean),
    unavailable: errors.length,
    blocked: errors.some(isBlockedError),
    allFailed: unique.length > 0 && errors.length === unique.length,
    firstError: errors[0],
  };
}

// For exhibitions: the artworks we can use, in order. Their artworks are kept in our Artwork
// collection, so they still load while the Met blocks us. If some fail we return the others;
// only if ALL of them fail we throw (503 when blocked, otherwise 502).
export async function getObjects(metObjectIds) {
  const { artworks, allFailed, firstError } = await loadObjects(metObjectIds);
  if (allFailed) throw firstError;
  return artworks;
}

// ---------- ArtworkSummary (plan section 6) ----------

// The small shape used in lists and inside exhibitions
export function toArtworkSummary(artwork) {
  return {
    source: 'met',
    itemKey: `met:${artwork.metObjectId}`,
    metObjectId: artwork.metObjectId,
    // stripHtml again for plain objects (an Artwork document already cleans these in its getters)
    title: stripHtml(artwork.title),
    artist: stripHtml(artwork.artist),
    date: stripHtml(artwork.date),
    department: stripHtml(artwork.department),
    objectURL: artwork.objectURL,
    imageUrl: `/api/collection/image/${artwork.metObjectId}?size=small`,
  };
}

// ---------- Search ----------

async function searchIds({ q, departmentId, isHighlight, offset, limit }) {
  const params = new URLSearchParams({
    q,
    hasImages: 'true',
    offset: String(offset),
    limit: String(limit),
  });
  if (departmentId) params.set('departmentId', String(departmentId));
  if (isHighlight) params.set('isHighlight', 'true');
  const url = `${BASE_URL}/v1.1/search?${params}`;

  return searchCache.wrap(url, async () => {
    const data = await fetchJson(url);
    if (!data) return { total: 0, objectIDs: [] };
    return {
      total: Number(data.total) || 0,
      objectIDs: Array.isArray(data.objectIDs) ? data.objectIDs : [],
    };
  });
}

export async function search({ q, departmentId, isHighlight, page, limit }) {
  const { total, objectIDs } = await searchIds({
    q,
    departmentId,
    isHighlight,
    offset: (page - 1) * limit,
    limit,
  });
  // Sometimes the Met returns more than limit, so we cut the list
  const ids = objectIDs.slice(0, limit);
  const { artworks, unavailable, blocked, allFailed, firstError } = await loadObjects(ids);

  // Nothing to show because the Met is blocking us: a clear 503 instead of an empty list
  if (blocked && artworks.length === 0) throw blockedError();
  if (allFailed) throw firstError;

  // Some IDs are dropped (not public domain / no image), so total is approximate (plan section 7).
  // Artworks we couldn't load are not dropped silently: the answer says how many are missing.
  const result = { items: artworks.map(toArtworkSummary), total, page, limit };
  if (unavailable > 0) {
    result.incomplete = true;
    result.unavailableCount = unavailable;
  }
  return result;
}

// ---------- Image proxy ----------

const inFlightImages = new Map();

function parseMetImageUrl(rawSrc) {
  let url;
  try {
    url = new URL(rawSrc);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !isAllowedImageHost(url.hostname)) return null;
  return url;
}

async function downloadMetImage(url, retried = false) {
  let response;
  try {
    response = await metFetch(url, {
      headers: { ...HEADERS, Accept: 'image/*' },
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });
  } catch (err) {
    if (isBlockedError(err)) throw err;
    if (!retried) {
      await sleep(RETRY_DELAY_MS);
      return downloadMetImage(url, true);
    }
    console.error('[metService] image request failed:', url.href, err.cause?.code || err.name);
    throw upstreamError('Could not load the image from The Met');
  }

  if (response.status === 403) {
    startBlock(url.href);
    throw blockedError();
  }
  // Even after a redirect, the final address must still be an official Met image server (images*.metmuseum.org)
  const finalUrl = new URL(response.url);
  if (finalUrl.protocol !== 'https:' || !isAllowedImageHost(finalUrl.hostname)) {
    throw upstreamError('Unexpected image location');
  }
  if (!response.ok) {
    const canRetry = response.status === 429 || response.status >= 500;
    if (canRetry && !retried) {
      await sleep(RETRY_DELAY_MS);
      return downloadMetImage(url, true);
    }
    console.error('[metService] image bad status:', url.href, response.status);
    throw upstreamError(`Could not load the image from The Met (${response.status})`);
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  if (!contentType.startsWith('image/')) throw upstreamError('The Met returned a non-image file');

  return { buffer: Buffer.from(await response.arrayBuffer()), contentType };
}

// Only takes a metObjectId; finds the URL itself and only downloads from images.metmuseum.org.
// Deduplicates concurrent fetches, retries transient failures, and falls back between large/small URLs.
export async function getImage(metObjectId, size = 'small') {
  const cacheKey = `${metObjectId}:${size}`;
  const hit = imageCache.get(cacheKey);
  if (hit) return hit;

  if (isMetBlocked()) throw blockedError();
  if (inFlightImages.has(cacheKey)) return inFlightImages.get(cacheKey);

  const promise = (async () => {
    const artwork = await getObject(metObjectId);
    const primarySrc =
      size === 'large' ? artwork.imageLarge || artwork.imageSmall : artwork.imageSmall;
    const fallbackSrc =
      size === 'large' ? artwork.imageSmall : artwork.imageLarge;

    const primaryUrl = parseMetImageUrl(primarySrc);
    if (!primaryUrl) throw new ApiError(404, 'NOT_FOUND', 'Image not found');

    let image;
    try {
      image = await downloadMetImage(primaryUrl);
    } catch (err) {
      if (isBlockedError(err)) throw err;
      const fallbackUrl =
        fallbackSrc && fallbackSrc !== primarySrc ? parseMetImageUrl(fallbackSrc) : null;
      if (!fallbackUrl) throw err;
      image = await downloadMetImage(fallbackUrl);
    }

    if (size === 'small' || image.buffer.length <= 2 * 1024 * 1024) {
      imageCache.set(cacheKey, image);
    }
    return image;
  })();

  inFlightImages.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightImages.delete(cacheKey);
  }
}
