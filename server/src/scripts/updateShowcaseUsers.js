// Gives the live showcase accounts their names, emails and profile pictures from showcaseData.js, in place.
// Use it when people in showcaseData.js changed after seedShowcase.js was run and the data around them (and
// the real accounts that signed up since) has to stay.
//
// Run from the server folder:
//   node src/scripts/updateShowcaseUsers.js --target=test --dry-run
//   node src/scripts/updateShowcaseUsers.js --target=production --confirm-production
//
// Only the demo curator and the community accounts of showcaseData.js are changed. An account counts as one of
// them only if its username AND its email are the ones the showcase gave it (old or new) and it is not an admin.
// Every one of them has to be found, otherwise nothing is changed.
//   - username: the name in showcaseData.js (before: the `key`)
//   - email: the one in showcaseData.js; the demo curator keeps the email it has
//   - avatar: data, contentType and updatedAt, the fields PUT /api/users/me/avatar writes
// Password, bio, role, settings and dates stay. Follows, likes, comments, exhibitions and notifications point to
// accounts by id, so they show the new names without being changed.
//
// Before changing anything the script looks for the old usernames in every text of every collection. If one is
// mentioned somewhere (a comment, a bio, a notification), it lists the places and stops, because the text has
// to be edited by hand. Then it writes a verified backup to server/backups/.
import mongoose from 'mongoose';

import { User } from '../models/User.js';
import { renderAvatars } from './showcaseAvatars.js';
import { CURATOR, USERS } from './showcaseData.js';
import { backupDatabase, connectToTarget, log, logBackup, readEnv } from './showcaseShared.js';

const PEOPLE = [CURATOR, ...USERS];

function parseArgs(argv) {
  const args = { target: null, confirmProduction: false, dryRun: false };
  for (const arg of argv) {
    if (arg.startsWith('--target=')) args.target = arg.slice('--target='.length);
    else if (arg === '--confirm-production') args.confirmProduction = true;
    else if (arg === '--dry-run') args.dryRun = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  if (!['test', 'production'].includes(args.target))
    throw new Error('--target must be test or production');
  if (args.target === 'production' && !args.confirmProduction && !args.dryRun)
    throw new Error('Refusing to change the production database without --confirm-production.');
  return args;
}

// Calls visit(path, text) for every string inside a document
function eachText(value, visit, at = '') {
  if (typeof value === 'string') visit(at, value);
  else if (Array.isArray(value)) value.forEach((v) => eachText(v, visit, `${at}[]`));
  else if (value && Object.getPrototypeOf(value) === Object.prototype) {
    for (const [key, v] of Object.entries(value)) eachText(v, visit, at ? `${at}.${key}` : key);
  }
}

// Where the old usernames are mentioned, apart from the username and email of the accounts themselves
async function findMentions(db) {
  const oldNames = PEOPLE.filter((p) => p.key !== p.username).map((p) => p.key);
  const pattern = new RegExp(`(?<![a-z0-9_])(${oldNames.join('|')})(?![a-z0-9_])`, 'i');
  const mentions = [];
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (name.startsWith('system.')) continue;
    const cursor = db
      .collection(name)
      .find({}, { projection: { 'avatar.data': 0, passwordHash: 0 } });
    for await (const doc of cursor) {
      eachText(doc, (at, text) => {
        if (name === 'users' && (at === 'username' || at === 'email')) return;
        const match = text.match(pattern);
        if (match) mentions.push(`${name}.${at} (${doc._id}): ${match[1]}`);
      });
    }
  }
  return mentions;
}

// Finds the accounts and works out what has to change. Changes nothing.
async function buildPlan(avatars) {
  const problems = [];
  const changes = [];
  const curatorEmail = (readEnv('SEED_CURATOR_EMAIL') || 'curator@example.com').toLowerCase();
  for (const person of PEOPLE) {
    const isCurator = person === CURATOR;
    const emails = isCurator ? [curatorEmail] : [`${person.key}@example.com`, person.email];
    const matches = await User.find({
      username: { $in: [person.key, person.username] },
      email: { $in: emails },
      role: 'user',
    }).select('username email +avatar.data +avatar.contentType avatar.updatedAt');
    if (matches.length !== 1) {
      problems.push(`${person.key}: found ${matches.length} accounts, expected 1`);
      continue;
    }
    const [user] = matches;
    const email = isCurator ? user.email : person.email;
    const taken = await User.exists({
      _id: { $ne: user._id },
      $or: [{ username: person.username }, { email }],
    });
    if (taken) problems.push(`${person.key}: "${person.username}" or its email is already in use`);

    const avatar = avatars.get(person.key);
    const set = {};
    if (user.username !== person.username) set.username = person.username;
    if (user.email !== email) set.email = email;
    if (!user.avatar?.data || !avatar.data.equals(user.avatar.data)) {
      set['avatar.data'] = avatar.data;
      set['avatar.contentType'] = avatar.contentType;
      set['avatar.updatedAt'] = new Date();
    }
    if (Object.keys(set).length) {
      changes.push({ id: user._id, from: user.username, to: person.username, email, set });
    }
  }
  if (problems.length) {
    throw new Error(`Nothing was changed:\n  ${problems.join('\n  ')}`);
  }
  return changes;
}

async function apply(changes) {
  for (const { id, from, set } of changes) {
    // Matching on the old name too, so an account that was edited in the meantime is left alone
    const { matchedCount } = await User.updateOne(
      { _id: id, username: from, role: 'user' },
      { $set: set },
      { timestamps: false, runValidators: true }
    );
    if (matchedCount !== 1) throw new Error(`${from}: the account changed while updating`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const db = await connectToTarget(args.target);

  log('\nCropping profile pictures');
  const avatars = await renderAvatars(PEOPLE);

  const mentions = await findMentions(db);
  if (mentions.length) {
    throw new Error(`Old usernames are mentioned in:\n  ${mentions.join('\n  ')}`);
  }
  log('\nOld usernames are not mentioned in any text');

  const changes = await buildPlan(avatars);
  if (changes.length === 0) {
    log('Nothing to change: the accounts already match showcaseData.js.');
    return;
  }
  const others = (await User.countDocuments()) - PEOPLE.length;
  log(`\nAccounts to update: ${changes.length} (${others} other accounts are not touched)`);
  for (const c of changes) {
    const what = 'avatar.data' in c.set ? '  + avatar' : '';
    log(`  ${c.from.padEnd(24)} -> ${c.to.padEnd(20)} ${c.email}${what}`);
  }
  if (args.dryRun) {
    log('\n--dry-run: nothing was changed.');
    return;
  }

  log('\nBacking up every collection');
  logBackup(await backupDatabase(db));

  log('\nUpdating');
  await apply(changes);
  if ((await buildPlan(avatars)).length) throw new Error('Some accounts still differ');
  log(`  ${changes.length} accounts updated and checked`);
}

main()
  .catch((err) => {
    console.error(`\nUpdate failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
