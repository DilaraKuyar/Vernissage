// Backend tests with Vitest + Supertest.
// They use a separate test database: add MONGODB_URI_TEST to server/.env and run "npm test".
// WARNING: the test database is cleared before every test. Never use the real database here!
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../config/db.js'; // also applies the DNS fix for mongodb+srv on Windows

// Mock the Met service so tests don't call the real Met API
vi.mock('../services/metService.js', () => {
  const fake = (id) => ({
    metObjectId: id,
    title: `Artwork ${id}`,
    artist: 'Test Artist',
    imageSmall: 'https://images.metmuseum.org/small.jpg',
    imageLarge: 'https://images.metmuseum.org/large.jpg',
  });
  return {
    getObjects: vi.fn(async (ids) => [...new Set(ids)].map(fake)),
    getObject: vi.fn(async (id) => fake(id)),
    getDepartments: vi.fn(async () => []),
    search: vi.fn(async () => ({ items: [], total: 0, page: 1, limit: 20 })),
    toArtworkSummary: vi.fn((a) => ({ source: 'met', itemKey: `met:${a.metObjectId}`, ...a })),
    getImage: vi.fn(),
  };
});

// Mock DNS so the email domain check never uses the internet: every domain has a mail server except
// the ones in NO_MAIL_DOMAINS (as if they did not exist)
const NO_MAIL_DOMAINS = new Set(['no-mail.invalid']);
vi.mock('node:dns/promises', () => {
  const missing = () => Object.assign(new Error('not found'), { code: 'ENOTFOUND' });
  const resolveMx = vi.fn(async (domain) => {
    if (NO_MAIL_DOMAINS.has(domain)) throw missing();
    return [{ exchange: `mx.${domain}`, priority: 10 }];
  });
  const resolve4 = vi.fn(async () => {
    throw missing();
  });
  const resolve6 = resolve4;
  return { default: { resolveMx, resolve4, resolve6 }, resolveMx, resolve4, resolve6 };
});

const { default: app } = await import('../app.js');
const { User } = await import('../models/User.js');

const TEST_URI = process.env.MONGODB_URI_TEST;

// A tiny buffer that starts like a real JPEG (FF D8 FF ...)
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100, 1)]);

async function registerUser(name) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username: name, email: `${name}@test.dev`, password: 'password123' });
  return { token: res.body.token, user: res.body.user };
}

async function makeAdmin(name) {
  const { user } = await registerUser(name);
  await User.updateOne({ _id: user._id }, { role: 'admin' });
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: `${name}@test.dev`, password: 'password123' });
  return { token: res.body.token, user: res.body.user };
}

const metItems = (n) =>
  Array.from({ length: n }, (_, i) => ({ source: 'met', metObjectId: 1000 + i, slot: i }));

async function createExhibition(token, items = metItems(3)) {
  const res = await request(app)
    .post('/api/exhibitions')
    .set('Authorization', `Bearer ${token}`)
    .send({ title: 'Test Exhibition', items });
  return res.body;
}

async function publish(token, id) {
  return request(app)
    .patch(`/api/exhibitions/${id}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'published' });
}

describe.skipIf(!TEST_URI)('Vernissage API', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_URI);
    await mongoose.connection.syncIndexes();
  });

  beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe('Auth', () => {
    it('registers a user (201) without passwordHash', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'ayse', email: 'ayse@test.dev', password: 'password123' });
      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects the same email (409)', async () => {
      await registerUser('ayse');
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other', email: 'ayse@test.dev', password: 'password123' });
      expect(res.status).toBe(409);
    });

    it('rejects a short password (400)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'ayse', email: 'ayse@test.dev', password: '123' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts an email whose domain has a mail server and stores it trimmed, in lower case', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'mehmet', email: '  Mehmet@Mail.Example ', password: 'password123' });
      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe('mehmet@mail.example');

      const login = await request(app)
        .post('/api/auth/login')
        .send({ email: ' MEHMET@mail.example', password: 'password123' });
      expect(login.status).toBe(200);
    });

    it('rejects an email whose domain takes no mail (400, email field error)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'nomail', email: 'someone@no-mail.invalid', password: 'password123' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual([
        { path: 'email', message: "This email domain doesn't seem to accept mail." },
      ]);
      expect(await User.countDocuments({ username: 'nomail' })).toBe(0);
    });

    it('rejects a wrong password (401) and never returns passwordHash', async () => {
      await registerUser('ayse');
      const wrong = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ayse@test.dev', password: 'wrongpass1' });
      expect(wrong.status).toBe(401);

      const ok = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ayse@test.dev', password: 'password123' });
      expect(ok.status).toBe(200);
      expect(JSON.stringify(ok.body)).not.toContain('passwordHash');
    });
  });

  describe('Exhibitions', () => {
    it('requires a token to create (401)', async () => {
      const res = await request(app).post('/api/exhibitions').send({ title: 'No token' });
      expect(res.status).toBe(401);
    });

    it('rejects an exhibition without a title (400)', async () => {
      const owner = await registerUser('owner');
      const res = await request(app)
        .post('/api/exhibitions')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ description: 'No title here' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it("forbids editing someone else's exhibition (403)", async () => {
      const owner = await registerUser('owner');
      const other = await registerUser('other');
      const ex = await createExhibition(owner.token);
      const res = await request(app)
        .patch(`/api/exhibitions/${ex._id}`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ title: 'Hacked' });
      expect(res.status).toBe(403);
    });

    it('lets an admin edit any exhibition', async () => {
      const owner = await registerUser('owner');
      const admin = await makeAdmin('boss');
      const ex = await createExhibition(owner.token);
      const res = await request(app)
        .patch(`/api/exhibitions/${ex._id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'Edited by admin' });
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('Edited by admin');
    });

    it('refuses to publish with only 2 artworks (400)', async () => {
      const owner = await registerUser('owner');
      const ex = await createExhibition(owner.token, metItems(2));
      const res = await publish(owner.token, ex._id);
      expect(res.status).toBe(400);
    });

    it('hides a draft from other users (404)', async () => {
      const owner = await registerUser('owner');
      const other = await registerUser('other');
      const ex = await createExhibition(owner.token);
      const res = await request(app)
        .get(`/api/exhibitions/${ex._id}`)
        .set('Authorization', `Bearer ${other.token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('Likes & reactions', () => {
    it('toggles a like on and off', async () => {
      const owner = await registerUser('owner');
      const fan = await registerUser('fan');
      const ex = await createExhibition(owner.token);
      await publish(owner.token, ex._id);

      const on = await request(app)
        .post(`/api/exhibitions/${ex._id}/like`)
        .set('Authorization', `Bearer ${fan.token}`);
      expect(on.body).toEqual({ liked: true, likesCount: 1 });

      const off = await request(app)
        .post(`/api/exhibitions/${ex._id}/like`)
        .set('Authorization', `Bearer ${fan.token}`);
      expect(off.body).toEqual({ liked: false, likesCount: 0 });
    });

    it('adds, changes and removes a guest reaction', async () => {
      const owner = await registerUser('owner');
      const ex = await createExhibition(owner.token);
      await publish(owner.token, ex._id);
      const url = `/api/exhibitions/${ex._id}/items/${encodeURIComponent('met:1000')}/reactions`;
      const visitorId = 'guest-visitor-123';

      const add = await request(app).post(url).send({ type: 'moving', visitorId });
      expect(add.body.myReaction).toBe('moving');
      expect(add.body.counts.moving).toBe(1);

      const change = await request(app).post(url).send({ type: 'thoughtful', visitorId });
      expect(change.body.myReaction).toBe('thoughtful');
      expect(change.body.counts).toMatchObject({ moving: 0, thoughtful: 1 });

      const remove = await request(app).post(url).send({ type: 'thoughtful', visitorId });
      expect(remove.body.myReaction).toBeNull();
      expect(remove.body.counts.thoughtful).toBe(0);
    });
  });

  describe('User artworks', () => {
    const upload = (token, buffer, filename = 'art.jpg', contentType = 'image/jpeg') =>
      request(app)
        .post('/api/user-artworks')
        .set('Authorization', `Bearer ${token}`)
        .field('title', 'My painting')
        .field('styleMetObjectId', '1000')
        .attach('image', buffer, { filename, contentType });

    it('rejects a non-image file (400)', async () => {
      const u = await registerUser('painter');
      const res = await upload(u.token, Buffer.from('hello'), 'note.txt', 'text/plain');
      expect(res.status).toBe(400);
    });

    it('rejects a file over 1 MB (400)', async () => {
      const u = await registerUser('painter');
      const big = Buffer.concat([JPEG, Buffer.alloc(1024 * 1024 + 10)]);
      const res = await upload(u.token, big);
      expect(res.status).toBe(400);
    });

    it("forbids deleting someone else's artwork (403)", async () => {
      const a = await registerUser('painter');
      const b = await registerUser('thief');
      const created = await upload(a.token, JPEG);
      expect(created.status).toBe(201);
      const res = await request(app)
        .delete(`/api/user-artworks/${created.body.id}`)
        .set('Authorization', `Bearer ${b.token}`);
      expect(res.status).toBe(403);
    });

    it('sends a published exhibition left with fewer than 3 artworks back to draft', async () => {
      const u = await registerUser('painter');
      const created = await upload(u.token, JPEG);
      const photo = { source: 'user', userArtworkId: created.body.id };
      const auth = (req) => req.set('Authorization', `Bearer ${u.token}`);

      // "Small" would drop to 2 artworks, "Large" keeps 3, the draft stays a draft
      const small = await createExhibition(u.token, [...metItems(2), { ...photo, slot: 2 }]);
      const large = await createExhibition(u.token, [...metItems(3), { ...photo, slot: 3 }]);
      const draft = await createExhibition(u.token, [...metItems(2), { ...photo, slot: 2 }]);
      expect((await publish(u.token, small._id)).status).toBe(200);
      expect((await publish(u.token, large._id)).status).toBe(200);

      const usage = await auth(request(app).get(`/api/user-artworks/${created.body.id}/usage`));
      expect(usage.status).toBe(200);
      const byId = Object.fromEntries(usage.body.exhibitions.map((e) => [e.id, e]));
      expect(usage.body.exhibitions).toHaveLength(3);
      expect(byId[small._id]).toMatchObject({
        status: 'published',
        artworksLeft: 2,
        becomesDraft: true,
      });
      expect(byId[large._id]).toMatchObject({
        status: 'published',
        artworksLeft: 3,
        becomesDraft: false,
      });
      expect(byId[draft._id]).toMatchObject({
        status: 'draft',
        artworksLeft: 2,
        becomesDraft: false,
      });

      const del = await auth(request(app).delete(`/api/user-artworks/${created.body.id}`));
      expect(del.status).toBe(204);

      const after = async (id) => (await auth(request(app).get(`/api/exhibitions/${id}`))).body;
      expect(await after(small._id)).toMatchObject({ status: 'draft' });
      expect((await after(small._id)).items).toHaveLength(2);
      expect(await after(large._id)).toMatchObject({ status: 'published' });
      expect((await after(large._id)).items).toHaveLength(3);
      expect(await after(draft._id)).toMatchObject({ status: 'draft' });
    });

    it("forbids reading the usage of someone else's artwork (403)", async () => {
      const a = await registerUser('painter');
      const b = await registerUser('thief');
      const created = await upload(a.token, JPEG);
      const res = await request(app)
        .get(`/api/user-artworks/${created.body.id}/usage`)
        .set('Authorization', `Bearer ${b.token}`);
      expect(res.status).toBe(403);
    });

    it('rejects the 21st artwork (400)', async () => {
      const u = await registerUser('painter');
      // Put 20 artworks straight into the database (uploading 20 files one by one is too slow)
      const { UserArtwork } = await import('../models/UserArtwork.js');
      const twenty = Array.from({ length: 20 }, (_, i) => ({
        owner: u.user._id,
        title: `Painting ${i + 1}`,
        image: JPEG,
      }));
      await UserArtwork.insertMany(twenty);

      const res = await upload(u.token, JPEG);
      expect(res.status).toBe(400);
    });
  });
});
