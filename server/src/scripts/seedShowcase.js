// Showcase data: replaces the whole database (except the Met artwork cache) with a realistic community of
// fictional curators, their exhibitions, follows, likes, comments, reactions and notifications.
// Content lives in showcaseData.js. seedDemo.js is a separate, smaller script and is not touched by this one.
//
// Run from the server folder:
//   node src/scripts/seedShowcase.js --target=test
//   node src/scripts/seedShowcase.js --target=production --confirm-production
//   node src/scripts/seedShowcase.js --target=test --prepare-only   (only loads the artworks, changes nothing else)
//
// --target=test uses MONGODB_URI_TEST, --target=production uses MONGODB_URI (both from server/.env).
// Required .env values: SEED_ADMIN_PASSWORD, SEED_CURATOR_PASSWORD, SEED_USER_PASSWORD (at least 8 characters).
// Optional: SEED_ADMIN_EMAIL, SEED_CURATOR_EMAIL. Passwords are never printed or written anywhere.
//
// What it does, in this order:
//   1. Loads every artwork of every exhibition: first from the Artwork cache in the database, otherwise from the
//      Met, one request at a time with a pause in between. On a 403 it waits at least 65 s and tries again.
//      Artworks the Met no longer offers are replaced by the exhibition's spares. Everything loaded is kept in the
//      Artwork cache, so if the script stops here, running it again continues where it left off.
//      Nothing else in the database has been changed at this point.
//   2. Backs up every collection to server/backups/backup-<date>-<database>.json (Extended JSON, readable
//      back with EJSON.parse) and checks the file. If the backup fails, the script stops and deletes nothing.
//   3. Empties every collection except artworks, then creates the showcase data. Random choices use a fixed
//      seed, so every run produces the same community. Counters (likesCount, viewsCount) match the records.
//
// Restoring a backup: parse the file with mongoose.mongo.BSON.EJSON.parse and insertMany each array of
// `collections` into the collection with the same name.
import { once } from 'node:events';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dns from 'node:dns';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { Artwork } from '../models/Artwork.js';
import { Comment } from '../models/Comment.js';
import { Exhibition, MIN_ITEMS_TO_PUBLISH } from '../models/Exhibition.js';
import { Follow } from '../models/Follow.js';
import { Like } from '../models/Like.js';
import { Notification } from '../models/Notification.js';
import { Reaction, REACTION_TYPES } from '../models/Reaction.js';
import { User } from '../models/User.js';
import { UserArtwork } from '../models/UserArtwork.js';
import { UserCollection } from '../models/UserCollection.js';
import { getObject } from '../services/metService.js';
import { ADMIN, CURATOR, EXHIBITIONS, FEATURED, RELATED, USERS } from './showcaseData.js';

const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BACKUP_DIR = path.join(SERVER_DIR, 'backups');
dotenv.config({ path: path.join(SERVER_DIR, '.env'), quiet: true });

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MET_GAP_MS = 1500; // pause between two Met requests
const MET_BLOCK_WAIT_MS = 65 * 1000; // the Met's firewall blocks for about a minute after a 403
const MET_MAX_TRIES = 6;
const UNUSABLE_RECHECK_MS = 30 * DAY; // same as metService
const MIN_PUBLISHED_ITEMS = 6;
const BCRYPT_ROUNDS = 10;
const KEEP_COLLECTIONS = new Set(['artworks']); // the Met cache: kept so we ask the Met less
const MODELS = [
  User,
  Exhibition,
  Like,
  Comment,
  Reaction,
  Follow,
  Notification,
  UserArtwork,
  UserCollection,
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (...args) => console.log(...args);

// ---------- Settings from the command line and .env ----------

function parseArgs(argv) {
  const args = { target: null, confirmProduction: false, prepareOnly: false, help: false };
  for (const arg of argv) {
    if (arg.startsWith('--target=')) args.target = arg.slice('--target='.length);
    else if (arg === '--confirm-production') args.confirmProduction = true;
    else if (arg === '--prepare-only') args.prepareOnly = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return args;
}

// Reads a value from .env. Placeholders from .env.example like "<choose_a_password>" count as missing.
function readEnv(name) {
  const value = process.env[name];
  return value && !/^<.*>$/.test(value.trim()) ? value : null;
}

// Checks the passwords without ever printing them. Returns the names of the problems.
function checkPasswords() {
  const problems = [];
  for (const name of ['SEED_ADMIN_PASSWORD', 'SEED_CURATOR_PASSWORD', 'SEED_USER_PASSWORD']) {
    const value = readEnv(name);
    if (!value) problems.push(`${name} is missing`);
    else if (value.length < 8) problems.push(`${name} is shorter than 8 characters`);
  }
  return problems;
}

// "vernissage_test on *.mongodb.net": enough to know where we are, without user name or password
function describeUri(uri) {
  try {
    const url = new URL(uri);
    const host = url.hostname.replace(/^[^.]+\./, '*.');
    const db = url.pathname.replace(/^\//, '') || '(default database)';
    return { db, host };
  } catch {
    return { db: '(unknown)', host: '(unknown)' };
  }
}

// ---------- Small helpers ----------

// Deterministic random numbers, so every run builds the same community
function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = createRandom(20261220);
const chance = (p) => random() < p;
const between = (min, max) => min + random() * (max - min);
const pick = (list) => list[Math.floor(random() * list.length)];
const clampDate = (ms, min, max) => new Date(Math.min(Math.max(ms, min), max));

function randomVisitorId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 20; i += 1) id += chars[Math.floor(random() * chars.length)];
  return id;
}

// How close two people's tastes are: 1 for a shared taste, 0.5 for related tastes, 0 otherwise
const relatedSet = new Set(RELATED.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
function tasteSimilarity(a = [], b = []) {
  let best = 0;
  for (const x of a) {
    for (const y of b) {
      if (x === y) return 1;
      if (relatedSet.has(`${x}|${y}`)) best = 0.5;
    }
  }
  return best;
}

// ---------- Checks on the content before anything happens ----------

function validateContent() {
  const errors = [];
  const people = new Map([CURATOR, ...USERS].map((u) => [u.key, u]));
  const seenIds = new Map();
  const nonAscii = /[^\x20-\x7e\n]/;

  for (const user of [ADMIN, CURATOR, ...USERS]) {
    if (user.bio.length > 200) errors.push(`${user.key}: bio is longer than 200 characters`);
    if (nonAscii.test(user.bio)) errors.push(`${user.key}: bio has non-ASCII characters`);
    if (!/^[a-z0-9_]{3,30}$/.test(user.username || user.key))
      errors.push(`${user.key}: bad username`);
  }
  for (const ex of EXHIBITIONS) {
    const owner = people.get(ex.owner);
    if (!owner) errors.push(`${ex.key}: unknown owner ${ex.owner}`);
    else if (ex.daysAgo >= owner.joinedDaysAgo)
      errors.push(`${ex.key}: created before its owner joined`);
    if (ex.title.length < 3 || ex.title.length > 80) errors.push(`${ex.key}: title length`);
    if (ex.description.length > 1000) errors.push(`${ex.key}: description is too long`);
    if (ex.items.length > 12) errors.push(`${ex.key}: more than 12 artworks`);
    const texts = [ex.title, ex.description, ...Object.values(ex.wallTexts || {})];
    for (const [author, text] of ex.comments || []) {
      if (!people.has(author)) errors.push(`${ex.key}: unknown comment author ${author}`);
      if (text.length > 500) errors.push(`${ex.key}: comment is too long`);
      texts.push(text);
    }
    if (texts.some((t) => nonAscii.test(t)))
      errors.push(`${ex.key}: text has non-ASCII characters`);
    for (const [id, text] of Object.entries(ex.wallTexts || {})) {
      if (!ex.items.includes(Number(id)))
        errors.push(`${ex.key}: wall text for ${id}, which is not hung`);
      if (text.length > 500) errors.push(`${ex.key}: wall text for ${id} is too long`);
    }
    for (const id of [...ex.items, ...ex.spares]) {
      if (seenIds.has(id))
        errors.push(`${ex.key}: artwork ${id} is also used in ${seenIds.get(id)}`);
      seenIds.set(id, ex.key);
    }
  }
  for (const key of FEATURED) {
    const ex = EXHIBITIONS.find((e) => e.key === key);
    if (!ex || ex.status === 'draft') errors.push(`featured ${key} is not a published exhibition`);
  }
  return errors;
}

// ---------- 1. Artworks ----------

let lastMetRequestAt = 0;

async function waitForMetTurn() {
  const wait = lastMetRequestAt + MET_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastMetRequestAt = Date.now();
}

// 'ok' when the artwork is usable (cached or loaded now), 'unusable' when the Met does not offer it.
// Throws when the Met keeps failing, so the run stops before the database is changed.
async function loadArtwork(metObjectId, stats) {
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
    `Could not load artwork ${metObjectId} from the Met after ${MET_MAX_TRIES} tries. Nothing was deleted; ` +
      'run the script again later (artworks loaded so far are cached).'
  );
}

// Picks the artworks each exhibition will hang: its own list, with spares filling the gaps
async function resolveArtworks() {
  const stats = { cached: 0, fetched: 0, unusable: 0 };
  const plan = new Map();
  const total = EXHIBITIONS.reduce((n, ex) => n + ex.items.length + ex.spares.length, 0);
  log(`\n1/3 Loading artworks (${total} candidates; cached ones need no Met request)`);

  for (const ex of EXHIBITIONS) {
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
        `"${ex.title}" has only ${chosen.length} usable artworks (needs ${minimum}). Nothing was deleted.`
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

// ---------- 2. Backup ----------

async function writeChunk(stream, chunk) {
  if (!stream.write(chunk)) await once(stream, 'drain');
}

async function backupDatabase(db) {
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

// ---------- 3. Showcase data ----------

function buildCommunity(plan, passwordHashes, now) {
  const people = [];
  const byKey = new Map();

  const addPerson = (data, { email, role, passwordHash }) => {
    const createdAt = new Date(now - data.joinedDaysAgo * DAY - between(1, 10) * HOUR);
    const doc = {
      _id: new mongoose.Types.ObjectId(),
      username: data.username || data.key,
      email,
      passwordHash,
      role,
      bio: data.bio,
      createdAt,
      updatedAt: createdAt,
    };
    const person = { ...data, doc };
    people.push(person);
    byKey.set(data.key, person);
  };

  addPerson(ADMIN, {
    email: readEnv('SEED_ADMIN_EMAIL') || 'admin@example.com',
    role: 'admin',
    passwordHash: passwordHashes.admin,
  });
  addPerson(CURATOR, {
    email: readEnv('SEED_CURATOR_EMAIL') || 'curator@example.com',
    role: 'user',
    passwordHash: passwordHashes.curator,
  });
  for (const [index, user] of USERS.entries()) {
    addPerson(user, {
      email: `${user.key}@example.com`,
      role: 'user',
      passwordHash: passwordHashes.users[index],
    });
  }

  const community = people.filter((p) => p.key !== ADMIN.key); // the people with a taste
  const admin = byKey.get(ADMIN.key);
  const latest = now - 20 * 60 * 1000;

  // Exhibitions
  const exhibitions = EXHIBITIONS.map((ex) => {
    const owner = byKey.get(ex.owner);
    const published = ex.status !== 'draft';
    const anchor = now - ex.daysAgo * DAY + between(-6, 6) * HOUR;
    const createdAt = new Date(
      Math.max(anchor - between(4, 40) * HOUR, owner.doc.createdAt.getTime() + HOUR)
    );
    const publishedAt = published ? clampDate(anchor, createdAt.getTime() + HOUR, latest) : null;
    const items = plan.get(ex.key).map((metObjectId, slot) => ({
      source: 'met',
      metObjectId,
      slot,
      wallText: ex.wallTexts?.[metObjectId] || '',
    }));
    return {
      ex,
      owner,
      published,
      doc: {
        _id: new mongoose.Types.ObjectId(),
        title: ex.title,
        description: ex.description,
        roomTheme: ex.roomTheme,
        owner: owner.doc._id,
        status: published ? 'published' : 'draft',
        visibility: 'public',
        items,
        coverMetObjectId: items[0].metObjectId,
        likesCount: 0,
        viewsCount: 0,
        featured: published && FEATURED.includes(ex.key),
        publishedAt,
        createdAt,
        updatedAt: publishedAt || new Date(createdAt.getTime() + between(1, 20) * HOUR),
      },
    };
  });
  const publishedShows = exhibitions.filter((e) => e.published);
  const popularityOf = new Map();
  for (const person of community) {
    const own = publishedShows.filter((e) => e.owner === person).map((e) => e.ex.popularity);
    popularityOf.set(person.key, own.length ? Math.max(...own) : 0);
  }

  // Follows: people with similar taste follow each other much more often
  const follows = [];
  const followSet = new Set();
  for (const follower of community) {
    for (const following of community) {
      if (follower === following) continue;
      const sim = tasteSimilarity(follower.tastes, following.tastes);
      // About 7 follows per person on average; similar tastes are still much more likely (~0.77 vs ~0.33)
      const p = 0.17 + 0.74 * sim + 0.22 * popularityOf.get(following.key);
      if (!chance(Math.min(p, 0.95))) continue;
      const start =
        Math.max(follower.doc.createdAt.getTime(), following.doc.createdAt.getTime()) + HOUR;
      follows.push({
        _id: new mongoose.Types.ObjectId(),
        follower: follower.doc._id,
        following: following.doc._id,
        createdAt: clampDate(between(start, latest), start, latest),
      });
      followSet.add(`${follower.key}>${following.key}`);
    }
  }

  // Comments come from the content file, in order, a few hours apart
  const comments = [];
  const commenters = new Map(); // exhibition key -> Set of commenter keys
  for (const show of publishedShows) {
    let time = show.doc.publishedAt.getTime();
    const keys = new Set();
    for (const [authorKey, text] of show.ex.comments || []) {
      const author = byKey.get(authorKey);
      time = Math.max(time + between(2, 30) * HOUR, author.doc.createdAt.getTime() + HOUR);
      const createdAt = clampDate(time, show.doc.publishedAt.getTime() + HOUR, latest);
      comments.push({
        _id: new mongoose.Types.ObjectId(),
        exhibition: show.doc._id,
        author: author.doc._id,
        text,
        edited: false,
        createdAt,
        updatedAt: createdAt,
        _ownerId: show.owner.doc._id,
      });
      if (author !== show.owner) keys.add(authorKey);
    }
    commenters.set(show.ex.key, keys);
  }

  // Likes: taste, the show's popularity and following the curator all count; commenters usually like too
  const likes = [];
  for (const show of publishedShows) {
    const start = show.doc.publishedAt.getTime() + HOUR;
    for (const person of [...community, admin]) {
      if (person === show.owner) continue;
      let p;
      if (person === admin) p = show.doc.featured ? 1 : 0.1;
      else if (commenters.get(show.ex.key).has(person.key)) p = 0.85;
      else {
        p =
          0.05 +
          0.4 * tasteSimilarity(person.tastes, show.owner.tastes) +
          0.35 * show.ex.popularity +
          (followSet.has(`${person.key}>${show.owner.key}`) ? 0.12 : 0);
      }
      if (!chance(Math.min(p, 0.95))) continue;
      likes.push({
        _id: new mongoose.Types.ObjectId(),
        user: person.doc._id,
        exhibition: show.doc._id,
        createdAt: clampDate(between(start, latest), start, latest),
        _ownerId: show.owner.doc._id,
      });
    }
  }

  // Reactions: logged-in visitors and guests. "Hot" artworks draw far more reactions than the rest,
  // and each artwork leans toward one kind of reaction.
  const reactions = [];
  const guestsByShow = new Map();
  for (const show of publishedShows) {
    const start = show.doc.publishedAt.getTime() + HOUR;
    const hot = new Set(show.ex.hot || []);
    const lean = new Map(show.doc.items.map((item) => [item.metObjectId, pick(REACTION_TYPES)]));
    const likerIds = new Set(
      likes.filter((l) => l.exhibition.equals(show.doc._id)).map((l) => l.user.toString())
    );
    const voters = [];
    for (const person of community) {
      if (person === show.owner) continue;
      const engaged =
        likerIds.has(person.doc._id.toString()) || commenters.get(show.ex.key).has(person.key);
      if (engaged || chance(0.2)) voters.push(`u:${person.doc._id}`);
    }
    const guests = Math.round(show.ex.popularity * 26 + between(2, 8));
    guestsByShow.set(show.ex.key, guests);
    for (let i = 0; i < guests; i += 1) voters.push(`v:${randomVisitorId()}`);

    for (const voterKey of voters) {
      for (const item of show.doc.items) {
        const isHot = hot.has(item.metObjectId);
        if (!chance(isHot ? 0.72 : 0.09 + 0.08 * show.ex.popularity)) continue;
        const type = chance(isHot ? 0.7 : 0.5) ? lean.get(item.metObjectId) : pick(REACTION_TYPES);
        const createdAt = clampDate(between(start, latest), start, latest);
        reactions.push({
          _id: new mongoose.Types.ObjectId(),
          exhibition: show.doc._id,
          itemKey: `met:${item.metObjectId}`,
          voterKey,
          type,
          createdAt,
          updatedAt: createdAt,
        });
      }
    }
  }

  // Counters straight from the records
  for (const show of publishedShows) {
    const id = show.doc._id;
    const likeCount = likes.filter((l) => l.exhibition.equals(id)).length;
    const commentCount = comments.filter((c) => c.exhibition.equals(id)).length;
    show.doc.likesCount = likeCount;
    show.doc.viewsCount = Math.round(
      likeCount * between(5, 8) +
        guestsByShow.get(show.ex.key) * 1.4 +
        commentCount * 3 +
        between(12, 40)
    );
  }

  // Notifications, built the same way the app builds them
  const notifications = [];
  const readBefore = now - 2 * DAY;
  const notify = (recipient, actor, type, createdAt, extra = {}) => {
    if (recipient.equals(actor)) return;
    notifications.push({
      _id: new mongoose.Types.ObjectId(),
      recipient,
      actor,
      type,
      exhibition: extra.exhibition || null,
      userCollection: null,
      message: extra.message || '',
      read: createdAt.getTime() < readBefore,
      createdAt,
    });
  };
  for (const f of follows) notify(f.following, f.follower, 'follow', f.createdAt);
  for (const l of likes)
    notify(l._ownerId, l.user, 'exhibition_like', l.createdAt, { exhibition: l.exhibition });
  for (const c of comments) {
    notify(c._ownerId, c.author, 'comment', c.createdAt, {
      exhibition: c.exhibition,
      message: c.text.slice(0, 140),
    });
  }
  for (const show of publishedShows) {
    for (const f of follows) {
      if (!f.following.equals(show.owner.doc._id) || f.createdAt >= show.doc.publishedAt) continue;
      notify(f.follower, show.owner.doc._id, 'new_exhibition', show.doc.publishedAt, {
        exhibition: show.doc._id,
      });
    }
  }

  const strip = ({ _ownerId, ...rest }) => rest;
  return {
    people,
    users: people.map((p) => p.doc),
    exhibitions: exhibitions.map((e) => e.doc),
    follows,
    likes: likes.map(strip),
    comments: comments.map(strip),
    reactions,
    notifications,
  };
}

async function emptyCollections(db) {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((name) => !name.startsWith('system.') && !KEEP_COLLECTIONS.has(name))
    .sort();
  const deleted = {};
  for (const name of names) {
    const { deletedCount } = await db.collection(name).deleteMany({});
    deleted[name] = deletedCount;
  }
  return deleted;
}

async function insertAll(data) {
  // timestamps: false keeps our createdAt / updatedAt values instead of "now"
  const options = { timestamps: false };
  await User.insertMany(data.users, options);
  await Exhibition.insertMany(data.exhibitions, options);
  await Follow.insertMany(data.follows, options);
  await Like.insertMany(data.likes, options);
  await Comment.insertMany(data.comments, options);
  await Reaction.insertMany(data.reactions, options);
  await Notification.insertMany(data.notifications, options);
}

// Reads everything back and checks the counters against the records
async function checkConsistency() {
  const problems = [];
  const exhibitions = await Exhibition.find({}, 'title likesCount status').lean();
  for (const ex of exhibitions) {
    const likes = await Like.countDocuments({ exhibition: ex._id });
    if (likes !== ex.likesCount)
      problems.push(`${ex.title}: likesCount ${ex.likesCount}, likes ${likes}`);
    if (
      ex.status === 'draft' &&
      (likes > 0 || (await Comment.countDocuments({ exhibition: ex._id })) > 0)
    ) {
      problems.push(`${ex.title}: draft has likes or comments`);
    }
  }
  return problems;
}

async function printSummary(people) {
  const counts = {
    users: await User.countDocuments(),
    exhibitions: await Exhibition.countDocuments(),
    published: await Exhibition.countDocuments({ status: 'published' }),
    drafts: await Exhibition.countDocuments({ status: 'draft' }),
    featured: await Exhibition.countDocuments({ featured: true }),
    follows: await Follow.countDocuments(),
    likes: await Like.countDocuments(),
    comments: await Comment.countDocuments(),
    reactions: await Reaction.countDocuments(),
    notifications: await Notification.countDocuments(),
    artworksInCache: await Artwork.countDocuments({ usable: { $ne: false } }),
  };
  log('\nSummary');
  for (const [name, value] of Object.entries(counts)) log(`  ${name.padEnd(16)} ${value}`);

  const featured = await Exhibition.find({ featured: true }, 'title').lean();
  log(`  featured: ${featured.map((e) => `"${e.title}"`).join(', ')}`);

  const top = await Reaction.aggregate([
    { $group: { _id: '$itemKey', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 },
  ]);
  const titles = await Artwork.find(
    { metObjectId: { $in: top.map((t) => Number(t._id.split(':')[1])) } },
    'metObjectId title artist'
  );
  const titleOf = new Map(
    titles.map((a) => [`met:${a.metObjectId}`, `${a.title} (${a.artist || 'unknown'})`])
  );
  log('  most reacted artworks:');
  for (const t of top) log(`    ${String(t.count).padStart(3)}  ${titleOf.get(t._id) || t._id}`);

  log('\nLogins (passwords are the SEED_*_PASSWORD values in server/.env):');
  for (const p of people.slice(0, 2))
    log(`  ${p.doc.role.padEnd(5)} ${p.doc.username} -> ${p.doc.email}`);
  log(
    `  user  ${people.length - 2} community accounts -> <username>@example.com (SEED_USER_PASSWORD)`
  );
}

// ---------- Main ----------

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.target) {
    log(
      'Usage: node src/scripts/seedShowcase.js --target=test|production [--confirm-production] [--prepare-only]'
    );
    if (!args.help) process.exitCode = 1;
    return;
  }
  if (!['test', 'production'].includes(args.target))
    throw new Error('--target must be test or production');
  if (args.target === 'production' && !args.confirmProduction && !args.prepareOnly) {
    throw new Error('Refusing to replace the production database without --confirm-production.');
  }

  // Everything that can be checked before connecting is checked first
  const contentErrors = validateContent();
  if (contentErrors.length > 0)
    throw new Error(`Content problems:\n  ${contentErrors.join('\n  ')}`);
  const passwordProblems = checkPasswords();
  if (passwordProblems.length > 0) {
    throw new Error(
      `Seed stopped: ${passwordProblems.join(', ')}. Add your own value(s) to server/.env. Nothing was changed.`
    );
  }

  const uri = readEnv(args.target === 'test' ? 'MONGODB_URI_TEST' : 'MONGODB_URI');
  if (!uri)
    throw new Error(
      `${args.target === 'test' ? 'MONGODB_URI_TEST' : 'MONGODB_URI'} is not set in server/.env`
    );
  if (args.target === 'test' && uri === readEnv('MONGODB_URI')) {
    throw new Error(
      'MONGODB_URI_TEST is the same as MONGODB_URI. Refusing to treat production as test.'
    );
  }

  dns.setServers(['8.8.8.8', '1.1.1.1']); // same as config/db.js (Atlas SRV lookups on some networks)
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const where = describeUri(uri);
  const isTestDb = /test/i.test(db.databaseName);
  if (args.target === 'test' && !isTestDb) {
    throw new Error(
      `--target=test but the database is "${db.databaseName}". Refusing to continue.`
    );
  }
  if (args.target === 'production' && isTestDb) {
    throw new Error(
      `--target=production but the database is "${db.databaseName}". Check MONGODB_URI.`
    );
  }
  log(`Target: ${db.databaseName} on ${where.host} (${args.target})`);

  // 1. Artworks (changes only the Artwork cache)
  const plan = await resolveArtworks();
  if (args.prepareOnly) {
    log('\n--prepare-only: artworks are ready in the cache. Nothing else was changed.');
    return;
  }

  // Passwords are hashed before anything is deleted
  const passwordHashes = {
    admin: await bcrypt.hash(readEnv('SEED_ADMIN_PASSWORD'), BCRYPT_ROUNDS),
    curator: await bcrypt.hash(readEnv('SEED_CURATOR_PASSWORD'), BCRYPT_ROUNDS),
    users: await Promise.all(
      USERS.map(() => bcrypt.hash(readEnv('SEED_USER_PASSWORD'), BCRYPT_ROUNDS))
    ),
  };
  const data = buildCommunity(plan, passwordHashes, Date.now());

  // 2. Backup. Any error here stops the script before the delete below.
  log('\n2/3 Backing up every collection');
  const backup = await backupDatabase(db);
  log(`  ${path.relative(SERVER_DIR, backup.file)} (${(backup.size / 1024).toFixed(0)} KB)`);
  for (const [name, count] of Object.entries(backup.written))
    log(`    ${name.padEnd(18)} ${count}`);

  // 3. Replace the data
  log('\n3/3 Replacing the data (the artworks cache is kept)');
  const deleted = await emptyCollections(db);
  log(
    `  emptied: ${
      Object.entries(deleted)
        .map(([n, c]) => `${n} (${c})`)
        .join(', ') || 'nothing'
    }`
  );
  await Promise.all(MODELS.map((model) => model.init())); // make sure all indexes exist
  await insertAll(data);

  const problems = await checkConsistency();
  if (problems.length > 0) throw new Error(`Consistency check failed:\n  ${problems.join('\n  ')}`);
  log('  counters checked: likesCount matches the likes of every exhibition');
  await printSummary(data.people);
}

main()
  .catch((err) => {
    console.error(`\nSeed failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
