// Demo data: creates 1 admin, 1 demo user and 5 published exhibitions with real Met artworks.
// Run it once from the server folder:  node src/scripts/seedDemo.js
// You can run it again; it deletes the old demo exhibitions first.
// Required .env values: SEED_ADMIN_PASSWORD, SEED_CURATOR_PASSWORD (there are no default passwords,
// because this repo is public). Optional: SEED_ADMIN_EMAIL
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Comment } from '../models/Comment.js';
import { Exhibition } from '../models/Exhibition.js';
import { Like } from '../models/Like.js';
import { Reaction } from '../models/Reaction.js';
import { User } from '../models/User.js';
import { search } from '../services/metService.js';

// Reads a password from .env. Placeholders from .env.example like "<choose_a_password>" count as missing.
function readPassword(name) {
  const value = process.env[name];
  return value && !/^<.*>$/.test(value) ? value : null;
}

const ADMIN = {
  username: 'admin',
  email: process.env.SEED_ADMIN_EMAIL || 'admin@vernissage.dev',
  password: readPassword('SEED_ADMIN_PASSWORD'),
};

const CURATOR = {
  username: 'demo_curator',
  email: 'curator@vernissage.dev',
  password: readPassword('SEED_CURATOR_PASSWORD'),
};

const THEMES = [
  {
    query: 'sunflowers',
    title: 'Fields of Gold',
    description: 'Sunflowers, wheat and summer light from across the centuries.',
    roomTheme: 'warm',
  },
  {
    query: 'ocean waves',
    title: 'The Restless Sea',
    description: 'Storms, calm waters and the people who lived by the sea.',
    roomTheme: 'white',
  },
  {
    query: 'samurai armor',
    title: 'Way of the Warrior',
    description: 'Armor, swords and portraits from feudal Japan.',
    roomTheme: 'dark',
  },
  {
    query: 'Egyptian amulet',
    title: 'Gifts for the Afterlife',
    description: 'Small objects made to protect the living and the dead in ancient Egypt.',
    roomTheme: 'warm',
  },
  {
    query: 'portrait woman',
    title: 'Faces of the Past',
    description: 'Portraits of women painted between the Renaissance and the 19th century.',
    roomTheme: 'white',
  },
];

const WALL_TEXTS = [
  'Notice how the artist uses light to lead your eye.',
  'Look closely at the details in the background.',
  'This piece was made for a private owner, not a museum.',
  'The colors here have barely changed in hundreds of years.',
];

async function upsertUser({ username, email, password }, role) {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.findOneAndUpdate(
    { email },
    { username, email, passwordHash, role },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
}

async function main() {
  // Stop before touching the database if a password is missing
  const missing = [
    !ADMIN.password && 'SEED_ADMIN_PASSWORD',
    !CURATOR.password && 'SEED_CURATOR_PASSWORD',
  ].filter(Boolean);
  if (missing.length > 0) {
    console.error(
      `Seed stopped: missing ${missing.join(' and ')}. Add your own password(s) to server/.env ` +
        'and run the script again. Nothing was changed in the database.'
    );
    process.exitCode = 1;
    return;
  }

  await connectDB();

  const admin = await upsertUser(ADMIN, 'admin');
  const curator = await upsertUser(CURATOR, 'user');
  console.log(`Users ready: ${admin.email} (admin), ${curator.email}`);

  // Delete the old demo exhibitions and their likes, comments and reactions
  const old = await Exhibition.find({ owner: { $in: [admin._id, curator._id] } }, '_id');
  const oldIds = old.map((e) => e._id);
  await Promise.all([
    Like.deleteMany({ exhibition: { $in: oldIds } }),
    Comment.deleteMany({ exhibition: { $in: oldIds } }),
    Reaction.deleteMany({ exhibition: { $in: oldIds } }),
    Exhibition.deleteMany({ _id: { $in: oldIds } }),
  ]);

  for (const [index, theme] of THEMES.entries()) {
    const { items: artworks } = await search({ q: theme.query, page: 1, limit: 20 });
    const picked = artworks.slice(0, 10);
    if (picked.length < 3) {
      console.warn(`Skipped "${theme.title}": only ${picked.length} artworks found`);
      continue;
    }

    const items = picked.map((artwork, slot) => ({
      source: 'met',
      metObjectId: artwork.metObjectId,
      slot,
      wallText: WALL_TEXTS[slot % WALL_TEXTS.length],
    }));

    await Exhibition.create({
      title: theme.title,
      description: theme.description,
      roomTheme: theme.roomTheme,
      owner: index === 0 ? admin._id : curator._id,
      status: 'published',
      publishedAt: new Date(Date.now() - index * 24 * 60 * 60 * 1000),
      featured: index < 2,
      items,
      coverMetObjectId: items[0].metObjectId,
      viewsCount: 20 + index * 7,
    });
    console.log(`Created "${theme.title}" with ${items.length} artworks`);
    // Short break between themes so we don't send too many requests to the Met at once
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  // Passwords are not printed; they are the ones in server/.env
  console.log('\nDemo login (passwords: SEED_ADMIN_PASSWORD, SEED_CURATOR_PASSWORD in .env):');
  console.log(`  admin   -> ${ADMIN.email}`);
  console.log(`  curator -> ${CURATOR.email}`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
