// Brings the artworks of existing showcase exhibitions in line with showcaseData.js, in place, without
// seeding again. Used when artworks are swapped in showcaseData.js after the showcase is already live.
//
// Run from the server folder:
//   node src/scripts/updateShowcaseArtworks.js --target=test --dry-run      (shows the plan; only the artwork cache fills)
//   node src/scripts/updateShowcaseArtworks.js --target=test
//   node src/scripts/updateShowcaseArtworks.js --target=production --confirm-production
//
// For every exhibition in showcaseData.js it finds the live exhibition by owner and title (or a former title
// listed below). Only exhibitions whose artworks differ from showcaseData.js are changed:
//   - the artworks, their order, wall texts and the cover follow showcaseData.js, and so do title and description;
//   - reactions on artworks that are no longer hung are deleted (they belong to nothing visible any more);
//   - likesCount is recomputed from the likes;
//   - comments listed in COMMENT_REWRITES that named a removed artwork get their new wording, and so does the
//     excerpt in the notification about them. Author, date and everything else stay;
//   - artworks that came in (in this run, or listed in SWAPPED_IN from an earlier run) and have no reactions
//     yet get reactions the way seedShowcase.js makes them: people who liked or commented on the show, some
//     other members and guest visitors react; "hot" artworks in showcaseData.js draw far more. Every such
//     artwork gets at least one. The random choices are fixed per exhibition, so --dry-run shows the same
//     numbers as the real run.
// Users, follows, likes, the other comments, the other reactions and notifications are not touched.
// Before changing anything it backs up the whole database to server/backups/ (see showcaseShared.js).
// Running it again changes nothing once the database matches showcaseData.js.
import mongoose from 'mongoose';

import { Artwork } from '../models/Artwork.js';
import { Comment } from '../models/Comment.js';
import { Exhibition } from '../models/Exhibition.js';
import { Follow } from '../models/Follow.js';
import { Like } from '../models/Like.js';
import { Notification } from '../models/Notification.js';
import { Reaction, REACTION_TYPES } from '../models/Reaction.js';
import { User } from '../models/User.js';
import { CURATOR, EXHIBITIONS, USERS } from './showcaseData.js';
import {
  backupDatabase,
  connectToTarget,
  createRandom,
  HOUR,
  log,
  logBackup,
  resolveArtworks,
} from './showcaseShared.js';

// Exhibitions renamed in showcaseData.js: their old titles still find them in the database
const FORMER_TITLES = {
  baroque_rubens: ['Flesh and Faith: Rubens and His Circle'],
  faces_twice: ['Venus, Twice: Antiquity and the Renaissance'],
};

// Comments that named an artwork which is no longer hung. `to` must be the comment's text in showcaseData.js.
const COMMENT_REWRITES = [
  {
    exhibition: 'baroque_dark',
    author: 'tempera_and_gold',
    from: 'I came for the Caravaggios and stayed for the Fortune-Teller. I had never noticed the second thief on the right.',
    to: 'I came for the Caravaggio and stayed for the Fortune-Teller. I had never noticed the second thief on the right.',
  },
  {
    exhibition: 'baroque_dark',
    author: 'marble_and_tempera',
    from: 'Cecco del Caravaggio deserves more attention. Glad to see him here.',
    to: 'Artemisia Gentileschi deserves more attention. Glad to see her here.',
  },
  {
    exhibition: 'postimp_structure',
    author: 'wave_and_brushstroke',
    from: 'Ia Orana Maria is one of my favorite paintings anywhere.',
    to: 'The Siesta is one of my favorite paintings anywhere.',
  },
  {
    exhibition: 'gold_ground',
    author: 'red_figure_rooms',
    from: 'The Crivelli Pieta is so sharp it almost hurts.',
    to: 'The Crivelli Saint George is so sharp it almost hurts.',
  },
  {
    exhibition: 'north_alps',
    author: 'chiaroscuro_hours',
    from: 'The Last Judgment panel is terrifying, in a good way.',
    to: 'The Memling Annunciation is breathtaking, in a quiet way.',
  },
  {
    exhibition: 'french_romantics',
    author: 'chiaroscuro_hours',
    from: 'The Natchez is heartbreaking.',
    to: 'Christ Asleep during the Tempest is breathtaking.',
  },
  {
    exhibition: 'greek_marble',
    author: 'nile_reed_notes',
    from: 'The kouros is so much bigger than I expected.',
    to: 'The lion is so much bigger than I expected.',
  },
  {
    exhibition: 'faces_twice',
    author: 'red_figure_rooms',
    from: 'Sleeping Eros is the best baby in art history.',
    to: "Caracalla's scowl is the best frown in art history.",
  },
];

// Artworks swapped in on 2026-12-20 (nudity review), before this script added reactions itself
const SWAPPED_IN = [
  436453, 437333, 437763, 436258, 436252, 436449, 51093, 437611, 438691, 437490, 437059, 436176,
  436178, 256924, 254843, 247958, 246569, 248089, 247922, 254780, 248483, 252890, 254801, 333993,
  12098, 55862, 247993, 437823, 253592, 435802, 248892, 436917, 252884, 437163, 436819, 436820,
  363671, 363669, 483445, 489102,
];

function parseArgs(argv) {
  const args = { target: null, confirmProduction: false, dryRun: false, help: false };
  for (const arg of argv) {
    if (arg.startsWith('--target=')) args.target = arg.slice('--target='.length);
    else if (arg === '--confirm-production') args.confirmProduction = true;
    else if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return args;
}

// The rewrites must agree with showcaseData.js, so a future seed writes the same words
function validateRewrites() {
  const errors = [];
  for (const r of COMMENT_REWRITES) {
    const ex = EXHIBITIONS.find((e) => e.key === r.exhibition);
    if (!ex) {
      errors.push(`comment rewrite: unknown exhibition ${r.exhibition}`);
      continue;
    }
    const texts = (ex.comments || []).filter(([author]) => author === r.author).map(([, t]) => t);
    if (!texts.includes(r.to))
      errors.push(
        `comment rewrite for ${r.exhibition}/${r.author}: new text is not in showcaseData.js`
      );
    if (texts.includes(r.from))
      errors.push(
        `comment rewrite for ${r.exhibition}/${r.author}: old text is still in showcaseData.js`
      );
    if (/[^\x20-\x7e]/.test(r.to))
      errors.push(`comment rewrite for ${r.exhibition}: non-ASCII text`);
  }
  return errors;
}

const sameIds = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

async function titlesOf(ids) {
  const docs = await Artwork.find({ metObjectId: { $in: ids } }, 'metObjectId title artist').lean();
  const byId = new Map(docs.map((d) => [d.metObjectId, d]));
  return (id) => {
    const d = byId.get(id);
    return d ? `${id} ${d.title}${d.artist ? ` (${d.artist})` : ''}` : String(id);
  };
}

async function countAll() {
  return {
    users: await User.countDocuments(),
    exhibitions: await Exhibition.countDocuments(),
    follows: await Follow.countDocuments(),
    likes: await Like.countDocuments(),
    comments: await Comment.countDocuments(),
    reactions: await Reaction.countDocuments(),
    notifications: await Notification.countDocuments(),
  };
}

// Finds the live exhibitions and works out what has to change. Changes nothing.
async function buildPlan() {
  // The live username is the name from showcaseData.js, or still the key (before updateShowcaseUsers.js ran)
  const keyOf = new Map(
    [CURATOR, ...USERS].flatMap((u) => [
      [u.username, u.key],
      [u.key, u.key],
    ])
  );
  const owners = new Map(
    (await User.find({ username: { $in: [...keyOf.keys()] } }, 'username').lean()).map((u) => [
      keyOf.get(u.username),
      u,
    ])
  );

  const found = [];
  const notFound = [];
  for (const ex of EXHIBITIONS) {
    const owner = owners.get(ex.owner);
    const titles = [ex.title, ...(FORMER_TITLES[ex.key] || [])];
    const docs = owner
      ? await Exhibition.find({ owner: owner._id, title: { $in: titles } }).lean()
      : [];
    if (docs.length === 0) notFound.push(ex);
    else if (docs.length > 1)
      throw new Error(
        `"${ex.title}" matches ${docs.length} exhibitions of ${ex.owner}. Nothing was changed.`
      );
    else found.push({ ex, doc: docs[0], owner });
  }

  // Exhibitions whose artworks differ from showcaseData.js (before spares are considered)
  const differing = found.filter(({ ex, doc }) => {
    const live = doc.items.filter((i) => i.source === 'met').map((i) => i.metObjectId);
    return !sameIds(live, ex.items) || doc.title !== ex.title;
  });

  // Makes sure the new artworks are in the Artwork cache (slowly from the Met if needed); spares fill gaps
  const resolved = differing.length ? await resolveArtworks(differing.map((d) => d.ex)) : new Map();

  const changes = [];
  for (const { ex, doc, owner } of differing) {
    const ids = resolved.get(ex.key);
    const live = doc.items.map((i) => i.metObjectId);
    if (sameIds(live, ids) && doc.title === ex.title && doc.description === ex.description)
      continue;
    if (doc.items.some((i) => i.source !== 'met'))
      throw new Error(`"${doc.title}" has user artworks; this script only handles Met artworks.`);
    const removed = live.filter((id) => !ids.includes(id));
    const added = ids.filter((id) => !live.includes(id));
    changes.push({ ex, doc, owner, ids, live, removed, added });
  }

  // Comment rewrites, matched by exhibition, author and the old text
  const rewrites = [];
  for (const r of COMMENT_REWRITES) {
    const target = found.find((f) => f.ex.key === r.exhibition);
    const author = owners.get(r.author);
    if (!target || !author) continue;
    const comments = await Comment.find(
      { exhibition: target.doc._id, author: author._id, text: r.from },
      '_id text'
    ).lean();
    for (const c of comments)
      rewrites.push({ ...r, comment: c, exhibitionId: target.doc._id, authorId: author._id });
  }

  const fills = await planReactions(found, changes, owners);
  return { found, notFound, changes, rewrites, fills };
}

// Reactions for artworks that came in and have none yet, made like seedShowcase.js makes them.
// Only published exhibitions; nothing is written here.
async function planReactions(found, changes, owners) {
  const community = [...owners.values()];
  const latest = Date.now() - 20 * 60 * 1000;
  const fills = [];
  for (const { ex, doc, owner } of found) {
    if (doc.status !== 'published' || !doc.publishedAt) continue;
    const change = changes.find((c) => c.doc._id.equals(doc._id));
    const hung = change ? change.ids : doc.items.map((i) => i.metObjectId);
    const incoming = new Set([...SWAPPED_IN, ...(change ? change.added : [])]);
    const targets = [];
    for (const id of hung.filter((i) => incoming.has(i))) {
      const existing = await Reaction.countDocuments({ exhibition: doc._id, itemKey: `met:${id}` });
      if (existing === 0) targets.push(id);
    }
    if (targets.length === 0) continue;

    // Fixed per exhibition, so a dry run and the real run agree
    const random = createRandom(parseInt(doc._id.toString().slice(-8), 16) ^ 20261220);
    const chance = (p) => random() < p;
    const between = (min, max) => min + random() * (max - min);
    const pick = (list) => list[Math.floor(random() * list.length)];

    // Voters: members who liked or commented always, other members sometimes, plus guest visitors
    const engaged = new Set([
      ...(await Like.find({ exhibition: doc._id }, 'user').lean()).map((l) => l.user.toString()),
      ...(await Comment.find({ exhibition: doc._id }, 'author').lean()).map((c) =>
        c.author.toString()
      ),
    ]);
    const voters = [];
    for (const person of community) {
      if (person._id.equals(owner._id)) continue;
      if (engaged.has(person._id.toString()) || chance(0.2)) voters.push(`u:${person._id}`);
    }
    const guests = (
      await Reaction.distinct('voterKey', { exhibition: doc._id, voterKey: /^v:/ })
    ).sort();
    const wanted = Math.round(ex.popularity * 26 + between(2, 8));
    while (guests.length < wanted) {
      let id = 'v:';
      for (let i = 0; i < 20; i += 1)
        id += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(random() * 36)];
      guests.push(id);
    }
    voters.push(...guests);

    const start = new Date(doc.publishedAt).getTime() + HOUR;
    const hot = new Set(ex.hot || []);
    const reactions = [];
    for (const id of targets) {
      const lean = pick(REACTION_TYPES);
      const isHot = hot.has(id);
      const mine = [];
      for (const voterKey of voters) {
        if (!chance(isHot ? 0.72 : 0.09 + 0.08 * ex.popularity)) continue;
        mine.push({ voterKey, type: chance(isHot ? 0.7 : 0.5) ? lean : pick(REACTION_TYPES) });
      }
      if (mine.length === 0) mine.push({ voterKey: pick(voters), type: lean }); // never left empty
      for (const r of mine) {
        const createdAt = new Date(Math.min(Math.max(between(start, latest), start), latest));
        reactions.push({
          exhibition: doc._id,
          itemKey: `met:${id}`,
          voterKey: r.voterKey,
          type: r.type,
          createdAt,
          updatedAt: createdAt,
        });
      }
    }
    fills.push({ ex, doc, targets, reactions });
  }
  return fills;
}

async function printPlan({ found, notFound, changes, rewrites, fills }) {
  log(`\nShowcase exhibitions found: ${found.length} of ${EXHIBITIONS.length}`);
  for (const ex of notFound) log(`  not found (left alone): "${ex.title}" by ${ex.owner}`);
  log(`Exhibitions to update: ${changes.length}`);
  const name = await titlesOf(changes.flatMap((c) => [...c.removed, ...c.added]));
  for (const c of changes) {
    const reactions = await Reaction.countDocuments({
      exhibition: c.doc._id,
      itemKey: { $in: c.removed.map((id) => `met:${id}`) },
    });
    const renamed = c.doc.title !== c.ex.title ? ` (was "${c.doc.title}")` : '';
    log(`\n  "${c.ex.title}"${renamed} by ${c.ex.owner}`);
    log(`    cover: ${c.live[0]} -> ${c.ids[0]}`);
    for (const id of c.removed) log(`    - ${name(id)}`);
    for (const id of c.added) log(`    + ${name(id)}`);
    log(`    reactions to delete: ${reactions}`);
  }
  if (rewrites.length) log('\nComments to reword:');
  for (const r of rewrites) log(`  ${r.author} on ${r.exhibition}: "${r.from}" -> "${r.to}"`);

  if (fills.length) {
    const total = fills.reduce((n, f) => n + f.reactions.length, 0);
    log(`\nReactions to add on incoming artworks: ${total}`);
    const fillName = await titlesOf(fills.flatMap((f) => f.targets));
    for (const f of fills) {
      log(`  "${f.ex.title}"`);
      for (const id of f.targets) {
        const n = f.reactions.filter((r) => r.itemKey === `met:${id}`).length;
        const hot = (f.ex.hot || []).includes(id) ? '  (hot)' : '';
        log(`    ${String(n).padStart(3)}  ${fillName(id)}${hot}`);
      }
    }
  }
}

async function apply({ changes, rewrites, fills }) {
  const result = {
    exhibitions: 0,
    reactionsDeleted: 0,
    reactionsAdded: 0,
    comments: 0,
    notifications: 0,
  };
  for (const c of changes) {
    const { deletedCount } = await Reaction.deleteMany({
      exhibition: c.doc._id,
      itemKey: { $in: c.removed.map((id) => `met:${id}`) },
    });
    result.reactionsDeleted += deletedCount;

    const items = c.ids.map((metObjectId, slot) => ({
      source: 'met',
      metObjectId,
      slot,
      wallText: c.ex.wallTexts?.[metObjectId] || '',
    }));
    const likesCount = await Like.countDocuments({ exhibition: c.doc._id });
    // timestamps: false keeps updatedAt, so the exhibition does not jump to "just updated"
    await Exhibition.updateOne(
      { _id: c.doc._id },
      {
        $set: {
          title: c.ex.title,
          description: c.ex.description,
          items,
          coverMetObjectId: items[0].metObjectId,
          likesCount,
        },
      },
      { timestamps: false, runValidators: true }
    );
    result.exhibitions += 1;
  }

  for (const r of rewrites) {
    await Comment.updateOne(
      { _id: r.comment._id },
      { $set: { text: r.to } },
      { timestamps: false }
    );
    result.comments += 1;
    const { modifiedCount } = await Notification.updateMany(
      {
        type: 'comment',
        exhibition: r.exhibitionId,
        actor: r.authorId,
        message: r.from.slice(0, 140),
      },
      { $set: { message: r.to.slice(0, 140) } }
    );
    result.notifications += modifiedCount;
  }

  for (const f of fills) {
    // timestamps: false keeps the planned createdAt / updatedAt
    const docs = await Reaction.insertMany(f.reactions, { timestamps: false });
    result.reactionsAdded += docs.length;
  }
  return result;
}

// Reads everything back: the updated exhibitions match the plan, no reaction points at an artwork that is
// not hung, and every likesCount matches its likes
async function verify(plan, before, result) {
  const problems = [];
  for (const c of plan.changes) {
    const doc = await Exhibition.findById(c.doc._id).lean();
    const ids = doc.items.map((i) => i.metObjectId);
    if (!sameIds(ids, c.ids)) problems.push(`${doc.title}: artworks do not match the plan`);
    if (doc.coverMetObjectId !== ids[0])
      problems.push(`${doc.title}: cover is not the first artwork`);
    if (doc.title !== c.ex.title) problems.push(`${c.ex.key}: title was not updated`);
  }
  for (const ex of await Exhibition.find({}, 'title items likesCount').lean()) {
    const hung = ex.items.map((i) =>
      i.source === 'met' ? `met:${i.metObjectId}` : `user:${i.userArtworkId}`
    );
    const stray = await Reaction.countDocuments({ exhibition: ex._id, itemKey: { $nin: hung } });
    if (stray > 0) problems.push(`${ex.title}: ${stray} reactions on artworks that are not hung`);
    const likes = await Like.countDocuments({ exhibition: ex._id });
    if (likes !== ex.likesCount)
      problems.push(`${ex.title}: likesCount ${ex.likesCount}, likes ${likes}`);
  }
  for (const f of plan.fills) {
    for (const id of f.targets) {
      const n = await Reaction.countDocuments({ exhibition: f.doc._id, itemKey: `met:${id}` });
      if (n === 0) problems.push(`${f.ex.title}: artwork ${id} still has no reactions`);
    }
  }
  const after = await countAll();
  for (const name of ['users', 'exhibitions', 'follows', 'likes', 'comments', 'notifications']) {
    if (after[name] !== before[name])
      problems.push(`${name}: ${before[name]} before, ${after[name]} after`);
  }
  if (after.reactions !== before.reactions - result.reactionsDeleted + result.reactionsAdded)
    problems.push(
      `reactions: ${before.reactions} before, ${after.reactions} after, ` +
        `${result.reactionsDeleted} deleted, ${result.reactionsAdded} added`
    );
  return { problems, after };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.target) {
    log(
      'Usage: node src/scripts/updateShowcaseArtworks.js --target=test|production [--confirm-production] [--dry-run]'
    );
    if (!args.help) process.exitCode = 1;
    return;
  }
  if (!['test', 'production'].includes(args.target))
    throw new Error('--target must be test or production');
  if (args.target === 'production' && !args.confirmProduction && !args.dryRun) {
    throw new Error('Refusing to change the production database without --confirm-production.');
  }
  const rewriteErrors = validateRewrites();
  if (rewriteErrors.length > 0)
    throw new Error(`Content problems:\n  ${rewriteErrors.join('\n  ')}`);

  const db = await connectToTarget(args.target);
  const plan = await buildPlan();
  await printPlan(plan);
  if (plan.changes.length === 0 && plan.rewrites.length === 0 && plan.fills.length === 0) {
    log('\nNothing to change: the database already matches showcaseData.js.');
    return;
  }
  if (args.dryRun) {
    log(
      '\n--dry-run: nothing was changed (new artworks may have been added to the artwork cache).'
    );
    return;
  }

  log('\nBacking up every collection');
  const backup = await backupDatabase(db);
  logBackup(backup);

  const before = await countAll();
  log('\nUpdating');
  const result = await apply(plan);
  log(
    `  ${result.exhibitions} exhibitions updated, ${result.reactionsDeleted} reactions deleted, ` +
      `${result.reactionsAdded} reactions added, ` +
      `${result.comments} comments and ${result.notifications} notifications reworded`
  );

  const { problems, after } = await verify(plan, before, result);
  if (problems.length > 0) throw new Error(`Check failed:\n  ${problems.join('\n  ')}`);
  log(
    '  checked: artworks and covers match, no reactions on removed artworks, every incoming artwork ' +
      'has reactions, likesCount matches likes'
  );
  log('\nCounts (before -> after)');
  for (const [name, value] of Object.entries(after))
    log(`  ${name.padEnd(14)} ${before[name]} -> ${value}`);
}

main()
  .catch((err) => {
    console.error(`\nUpdate failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
