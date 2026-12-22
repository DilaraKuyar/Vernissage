// Profile pictures for the showcase accounts: a square detail cropped from a public-domain artwork at The Met.
// showcaseData.js says which artwork and which part of it:
//   avatar: { metObjectId, crop: { x, y, size } }
// x and size are fractions of the image width, y is a fraction of the image height (top left corner).
// Used by seedShowcase.js and updateShowcaseUsers.js. Nothing here touches the database.
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

import { log, sleep } from './showcaseShared.js';

const MET_OBJECT_URL = 'https://collectionapi.metmuseum.org/public/collection/v1/objects';
const CACHE_DIR = path.join(os.tmpdir(), 'vernissage-avatars'); // finished crops, so a second run is quick
const MET_GAP_MS = 1500;
const MET_BLOCK_WAIT_MS = 65 * 1000;
const MAX_TRIES = 4;

export const AVATAR_SIZE = 320; // px; the largest avatar on the site is 80 px wide
export const MAX_AVATAR_BYTES = 512 * 1024; // same limit as PUT /api/users/me/avatar

async function metFetch(url) {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt += 1) {
    await sleep(MET_GAP_MS);
    let response = null;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(90 * 1000) });
    } catch {
      // network problem: try again below
    }
    if (response?.ok) return response;
    if (response && response.status !== 403 && response.status !== 429 && response.status < 500) {
      throw new Error(`The Met answered ${response.status} for ${url}`);
    }
    const wait = response?.status === 403 ? MET_BLOCK_WAIT_MS * attempt : 4000 * attempt;
    log(`  The Met did not answer; waiting ${wait / 1000} s (try ${attempt}/${MAX_TRIES})`);
    if (attempt < MAX_TRIES) await sleep(wait);
  }
  throw new Error(`Could not load ${url} from the Met. Nothing was changed; try again later.`);
}

// Returns { data: Buffer, contentType } for one avatar entry of showcaseData.js
export async function renderAvatar({ metObjectId, crop }) {
  const name = [metObjectId, crop.x, crop.y, crop.size, AVATAR_SIZE].join('_');
  const file = path.join(CACHE_DIR, `${name}.jpg`);
  const contentType = 'image/jpeg';
  try {
    return { data: await fsp.readFile(file), contentType };
  } catch {
    // not rendered yet
  }

  const object = await (await metFetch(`${MET_OBJECT_URL}/${metObjectId}`)).json();
  const source = object.primaryImage || object.primaryImageSmall;
  if (!object.isPublicDomain || !source) {
    throw new Error(`Artwork ${metObjectId} is not public domain or has no image`);
  }
  const image = sharp(Buffer.from(await (await metFetch(source)).arrayBuffer()));
  const { width, height } = await image.metadata();
  const side = Math.round(crop.size * width);
  const left = Math.round(crop.x * width);
  const top = Math.round(crop.y * height);
  if (left + side > width || top + side > height) {
    throw new Error(`The crop of artwork ${metObjectId} reaches outside the image`);
  }
  const data = await image
    .extract({ left, top, width: side, height: side })
    .resize(AVATAR_SIZE, AVATAR_SIZE)
    .toColorspace('srgb')
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
  if (data.length > MAX_AVATAR_BYTES) throw new Error(`Avatar ${metObjectId} is too large`);

  await fsp.mkdir(CACHE_DIR, { recursive: true });
  await fsp.writeFile(file, data);
  return { data, contentType };
}

// Renders the avatar of every person that has one. Returns a Map of person key -> { data, contentType }.
export async function renderAvatars(people) {
  const avatars = new Map();
  for (const person of people) {
    if (person.avatar) avatars.set(person.key, await renderAvatar(person.avatar));
  }
  const kb = [...avatars.values()].map((a) => a.data.length / 1024);
  log(`  ${avatars.size} avatars, ${Math.min(...kb).toFixed(0)}-${Math.max(...kb).toFixed(0)} KB`);
  return avatars;
}
