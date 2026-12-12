// Everything that talks to the Met Collection API.
// Base URL: https://collectionapi.metmuseum.org/public/collection
// - /v1/departments: cached 24 hours
// - /v1.1/search with offset and limit: cached 1 hour (the old /v1/search is closed)
// - /v1/objects/<id>: first look in our Artwork collection, max 5 requests at the same time, 8 s timeout
// - artworks that are not public domain or have no image are skipped
// - if the Met does not answer we throw 502 UPSTREAM_ERROR
import { Artwork } from '../models/Artwork.js';
import { ApiError } from '../utils/ApiError.js';
import { departmentsCache, imageCache, searchCache } from './cache.js';

const BASE_URL = 'https://collectionapi.metmuseum.org/public/collection';
const TIMEOUT_MS = 8000;
const IMAGE_TIMEOUT_MS = 15000; // big images can take longer
// The Met's servers sometimes block requests that are not from a browser, so we send a User-Agent
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; Vernissage/1.0; student project)' };
const MAX_CONCURRENT = 5;
const MIN_GAP_MS = 120; // small pause between requests, so the Met does not think we are a bot
const RETRY_DELAY_MS = 1500;
const IMAGE_HOST = 'images.metmuseum.org';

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

// Returns null for 404, throws 502 for every other problem.
// If the Met says "slow down" (403, 429) or has a server error, we wait a bit and try one more time.
async function fetchJson(url, retried = false) {
  let response;
  try {
    response = await withLimit(() =>
      fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) })
    );
  } catch (err) {
    console.error('[metService] request failed:', url, err.cause?.code || err.name);
    throw upstreamError();
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    const canRetry = response.status === 403 || response.status === 429 || response.status >= 500;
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
  return {
    metObjectId: raw.objectID,
    title: raw.title || 'Untitled',
    artist: raw.artistDisplayName || '',
    date: raw.objectDate || '',
    medium: raw.medium || '',
    department: raw.department || '',
    departmentId: null,
    culture: raw.culture || '',
    imageSmall: raw.primaryImageSmall || '',
    imageLarge: raw.primaryImage || raw.primaryImageSmall || '',
    objectURL: raw.objectURL || '',
    isPublicDomain: Boolean(raw.isPublicDomain),
    fetchedAt: new Date(),
  };
}

function isUsable(raw) {
  return raw && raw.isPublicDomain === true && Boolean(raw.primaryImageSmall);
}

const inFlight = new Map(); // only one request at a time for the same artwork

// Returns the artwork, or null if we can't use it (not found / not public domain / no image).
async function findObject(metObjectId) {
  const cached = await Artwork.findOne({ metObjectId });
  if (cached) return cached;

  if (inFlight.has(metObjectId)) return inFlight.get(metObjectId);

  const promise = (async () => {
    const raw = await fetchJson(`${BASE_URL}/v1/objects/${metObjectId}`);
    if (!isUsable(raw)) return null; // we don't save artworks that are copyrighted or have no image
    return Artwork.findOneAndUpdate({ metObjectId }, toArtwork(raw), {
      upsert: true,
      new: true,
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

// Gets many artworks, skips the ones we can't use, keeps the order.
// If some requests fail we still return the others; only if ALL of them fail we throw 502.
export async function getObjects(metObjectIds) {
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
  if (unique.length > 0 && errors.length === unique.length) throw errors[0];
  return results.filter(Boolean);
}

// ---------- ArtworkSummary (plan section 6) ----------

// The small shape used in lists and inside exhibitions
export function toArtworkSummary(artwork) {
  return {
    source: 'met',
    itemKey: `met:${artwork.metObjectId}`,
    metObjectId: artwork.metObjectId,
    title: artwork.title,
    artist: artwork.artist,
    date: artwork.date,
    department: artwork.department,
    objectURL: artwork.objectURL,
    imageUrl: `/api/collection/image/${artwork.metObjectId}?size=small`,
  };
}

// ---------- Search ----------

async function searchIds({ q, departmentId, offset, limit }) {
  const params = new URLSearchParams({
    q,
    hasImages: 'true',
    offset: String(offset),
    limit: String(limit),
  });
  if (departmentId) params.set('departmentId', String(departmentId));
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

export async function search({ q, departmentId, page, limit }) {
  const { total, objectIDs } = await searchIds({
    q,
    departmentId,
    offset: (page - 1) * limit,
    limit,
  });
  // Sometimes the Met returns more than limit, so we cut the list
  const ids = objectIDs.slice(0, limit);
  const artworks = await getObjects(ids);
  // Some IDs are dropped (not public domain / no image), so total is approximate (plan section 7)
  return { items: artworks.map(toArtworkSummary), total, page, limit };
}

// ---------- Image proxy ----------

// Only takes a metObjectId; finds the URL itself and only downloads from images.metmuseum.org.
export async function getImage(metObjectId, size = 'small') {
  const cacheKey = `${metObjectId}:${size}`;
  if (size === 'small') {
    const hit = imageCache.get(cacheKey);
    if (hit) return hit;
  }

  const artwork = await getObject(metObjectId);
  const src = size === 'large' ? artwork.imageLarge || artwork.imageSmall : artwork.imageSmall;

  let url;
  try {
    url = new URL(src);
  } catch {
    throw new ApiError(404, 'NOT_FOUND', 'Image not found');
  }
  if (url.protocol !== 'https:' || url.hostname !== IMAGE_HOST) {
    throw new ApiError(404, 'NOT_FOUND', 'Image not found');
  }

  let response;
  try {
    response = await withLimit(() =>
      fetch(url, {
        headers: { ...HEADERS, Accept: 'image/*' },
        signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      })
    );
  } catch (err) {
    console.error('[metService] image request failed:', url.href, err.cause?.code || err.name);
    throw upstreamError('Could not load the image from The Met');
  }
  // Even after a redirect, the final address must still be the Met image server
  if (new URL(response.url).hostname !== IMAGE_HOST) {
    throw upstreamError('Unexpected image location');
  }
  if (!response.ok) {
    console.error('[metService] image bad status:', url.href, response.status);
    throw upstreamError(`Could not load the image from The Met (${response.status})`);
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  if (!contentType.startsWith('image/')) throw upstreamError('The Met returned a non-image file');

  const image = { buffer: Buffer.from(await response.arrayBuffer()), contentType };
  if (size === 'small') imageCache.set(cacheKey, image);
  return image;
}
