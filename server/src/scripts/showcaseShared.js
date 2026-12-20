// Helpers shared by seedShowcase.js and updateShowcaseArtworks.js: .env access, choosing the target database
// safely, loading artworks from the Met slowly, and backing up the whole database before any change.
// Nothing here prints a password or a connection string.
import { once } from 'node:events';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dns from 'node:dns';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { Artwork } from '../models/Artwork.js';
import { MIN_ITEMS_TO_PUBLISH } from '../models/Exhibition.js';
import { getObject } from '../services/metService.js';

export const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const BACKUP_DIR = path.join(SERVER_DIR, 'backups');
dotenv.config({ path: path.join(SERVER_DIR, '.env'), quiet: true });

export const DAY = 24 * 60 * 60 * 1000;
export const HOUR = 60 * 60 * 1000;
const MET_GAP_MS = 1500; // pause between two Met requests
const MET_BLOCK_WAIT_MS = 65 * 1000; // the Met's firewall blocks for about a minute after a 403
const MET_MAX_TRIES = 6;
const UNUSABLE_RECHECK_MS = 30 * DAY; // same as metService
export const MIN_PUBLISHED_ITEMS = 6;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const log = (...args) => console.log(...args);

// Deterministic random numbers, so every run builds the same community
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- .env and the target database ----------

// Reads a value from .env. Placeholders from .env.example like "<choose_a_password>" count as missing.
export function readEnv(name) {
  const value = process.env[name];
  return value && !/^<.*>$/.test(value.trim()) ? value : null;
}

// "vernissage_test on *.mongodb.net": enough to know where we are, without user name or password
export function describeUri(uri) {
  try {
    const url = new URL(uri);
    const host = url.hostname.replace(/^[^.]+\./, '*.');
    const db = url.pathname.replace(/^\//, '') || '(default database)';
    return { db, host };
  } catch {
    return { db: '(unknown)', host: '(unknown)' };
  }
}

// Connects to MONGODB_URI_TEST (target "test") or MONGODB_URI (target "production") and refuses to go on
// when the database name does not match the target. Returns the native db handle.
export async function connectToTarget(target) {
  const envName = target === 'test' ? 'MONGODB_URI_TEST' : 'MONGODB_URI';
  const uri = readEnv(envName);
  if (!uri) throw new Error(`${envName} is not set in server/.env`);
  if (target === 'test' && uri === readEnv('MONGODB_URI')) {
    throw new Error(
      'MONGODB_URI_TEST is the same as MONGODB_URI. Refusing to treat production as test.'
    );
  }

  dns.setServers(['8.8.8.8', '1.1.1.1']); // same as config/db.js (Atlas SRV lookups on some networks)
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const isTestDb = /test/i.test(db.databaseName);
  if (target === 'test' && !isTestDb) {
    throw new Error(
      `--target=test but the database is "${db.databaseName}". Refusing to continue.`
    );
  }
  if (target === 'production' && isTestDb) {
    throw new Error(
      `--target=production but the database is "${db.databaseName}". Check MONGODB_URI.`
    );
  }
  log(`Target: ${db.databaseName} on ${describeUri(uri).host} (${target})`);
  return db;
}

// ---------- Artworks ----------

let lastMetRequestAt = 0;

async function waitForMetTurn() {
  const wait = lastMetRequestAt + MET_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastMetRequestAt = Date.now();
}

// 'ok' when the artwork is usable (cached or loaded now), 'unusable' when the Met does not offer it.
// Throws when the Met keeps failing, so the caller stops before the database is changed.
export async function loadArtwork(metObjectId, stats) {
  const cached = await Artwork.findOne({ metObjectId }).lean();
  if (cached && cached.usable !== false) {
    stats.cached += 1;
    return 'ok';
  }
  // Marked unusable recently: metService would not ask the Met again either
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < UNUSABLE_RECHECK_MS) {
    stats.unusable += 1;
    return 'unusable';
  }

  for (let attempt = 1; attempt <= MET_MAX_TRIES; attempt += 1) {
    await waitForMetTurn();
    try {
      await getObject(metObjectId); // asks the Met only if the cache has nothing recent; saves the result
      stats.fetched += 1;
      return 'ok';
    } catch (err) {
      if (err.code === 'NOT_FOUND') {
        stats.unusable += 1;
        return 'unusable';
      }
      if (err.code === 'UPSTREAM_BLOCKED') {
        const wait = MET_BLOCK_WAIT_MS * attempt;
        log(
          `  The Met answered 403 for ${metObjectId}; waiting ${wait / 1000} s (try ${attempt}/${MET_MAX_TRIES})`
        );
        await sleep(wait);
        continue;
      }
      if (err.code === 'UPSTREAM_ERROR') {
        log(
          `  The Met did not answer for ${metObjectId}; trying again (try ${attempt}/${MET_MAX_TRIES})`
        );
        await sleep(5000 * attempt);
        continue;
      }
      throw err;
    }
  }
  throw new Error(
    `Could not load artwork ${metObjectId} from the Met after ${MET_MAX_TRIES} tries. Nothing was changed; ` +
      'run the script again later (artworks loaded so far are cached).'
  );
}

// Picks the artworks each exhibition will hang: its own list, with spares filling the gaps.
// Returns a Map of exhibition key -> list of Met object ids.
export async function resolveArtworks(exhibitions) {
  const stats = { cached: 0, fetched: 0, unusable: 0 };
  const plan = new Map();
  const total = exhibitions.reduce((n, ex) => n + ex.items.length + ex.spares.length, 0);
  log(`  Loading artworks (${total} candidates; cached ones need no Met request)`);

  for (const ex of exhibitions) {
    const chosen = [];
    const skipped = [];
    const spares = [...ex.spares];
    for (const id of ex.items) {
      let candidate = id;
      while (candidate !== undefined && (await loadArtwork(candidate, stats)) === 'unusable') {
        skipped.push(candidate);
        candidate = spares.shift();
      }
      if (candidate !== undefined) chosen.push(candidate);
    }
    const minimum =
      ex.status === 'draft' ? Math.min(MIN_ITEMS_TO_PUBLISH, ex.items.length) : MIN_PUBLISHED_ITEMS;
    if (chosen.length < minimum) {
      throw new Error(
        `"${ex.title}" has only ${chosen.length} usable artworks (needs ${minimum}). Nothing was changed.`
      );
    }
    if (skipped.length > 0) log(`  "${ex.title}": skipped unavailable ${skipped.join(', ')}`);
    plan.set(ex.key, chosen);
    log(`  ${String(chosen.length).padStart(2)} artworks  ${ex.title}`);
  }
  log(
    `  Done: ${stats.cached} from cache, ${stats.fetched} loaded from the Met, ${stats.unusable} unavailable`
  );
  return plan;
}

// ---------- Backup ----------

async function writeChunk(stream, chunk) {
  if (!stream.write(chunk)) await once(stream, 'drain');
}

// Writes every collection to server/backups/backup-<date>-<database>.json (canonical Extended JSON), reads the
// file back and compares the counts. Throws on any problem, so callers change nothing when the backup fails.
export async function backupDatabase(db) {
  const { EJSON } = mongoose.mongo.BSON;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  await fsp.mkdir(BACKUP_DIR, { recursive: true, mode: 0o700 });
  const file = path.join(BACKUP_DIR, `backup-${stamp}-${db.databaseName}.json`);
  const tmp = `${file}.partial`;

  const names = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((name) => !name.startsWith('system.'))
    .sort();

  const written = {};
  const stream = fs.createWriteStream(tmp, { mode: 0o600 });
  const meta = {
    database: db.databaseName,
    createdAt: new Date().toISOString(),
    format: 'canonical EJSON',
  };
  await writeChunk(stream, `{"meta":${JSON.stringify(meta)},"collections":{`);
  for (const [index, name] of names.entries()) {
    await writeChunk(stream, `${index ? ',' : ''}${JSON.stringify(name)}:[`);
    let count = 0;
    for await (const doc of db.collection(name).find({})) {
      await writeChunk(stream, (count ? ',' : '') + EJSON.stringify(doc, { relaxed: false }));
      count += 1;
    }
    await writeChunk(stream, ']');
    written[name] = count;
  }
  await writeChunk(stream, '}}');
  stream.end();
  await once(stream, 'finish');

  // Read the file back: it must parse and contain exactly what we wrote
  const handle = await fsp.open(tmp, 'r');
  await handle.sync();
  await handle.close();
  const parsed = EJSON.parse(await fsp.readFile(tmp, 'utf8'), { relaxed: false });
  for (const name of names) {
    const got = parsed.collections?.[name]?.length;
    if (got !== written[name]) {
      throw new Error(`Backup check failed for ${name}: wrote ${written[name]}, read back ${got}`);
    }
  }
  await fsp.rename(tmp, file);
  const { size } = await fsp.stat(file);
  return { file, written, size };
}

// Prints where the backup went and what it holds
export function logBackup(backup) {
  log(`  ${path.relative(SERVER_DIR, backup.file)} (${(backup.size / 1024).toFixed(0)} KB)`);
  for (const [name, count] of Object.entries(backup.written))
    log(`    ${name.padEnd(18)} ${count}`);
}
