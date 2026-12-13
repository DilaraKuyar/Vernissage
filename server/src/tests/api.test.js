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

function upload(token, buffer, filename = 'art.jpg', contentType = 'image/jpeg') {
  return request(app)
    .post('/api/user-artworks')
    .set('Authorization', `Bearer ${token}`)
    .field('title', 'My painting')
    .field('styleMetObjectId', '1000')
    .attach('image', buffer, { filename, contentType });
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

// Empties every collection but keeps them and their indexes.
// The test database user may not drop the database, so dropDatabase is not used.
async function clearDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

describe.skipIf(!TEST_URI)('Vernissage API', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_URI);
    await mongoose.connection.syncIndexes();
  });

  beforeEach(clearDatabase);

  afterAll(async () => {
    await clearDatabase();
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

    it("forbids editing someone else's published exhibition (403)", async () => {
      const owner = await registerUser('owner');
      const other = await registerUser('other');
      const ex = await createExhibition(owner.token);
      await publish(owner.token, ex._id);
      const res = await request(app)
        .patch(`/api/exhibitions/${ex._id}`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ title: 'Hacked' });
      expect(res.status).toBe(403);
      const del = await request(app)
        .delete(`/api/exhibitions/${ex._id}`)
        .set('Authorization', `Bearer ${other.token}`);
      expect(del.status).toBe(403);
    });

    it("answers 404, not 403, when changing someone else's draft (it stays secret)", async () => {
      const owner = await registerUser('owner');
      const other = await registerUser('other');
      const ex = await createExhibition(owner.token);
      const res = await request(app)
        .patch(`/api/exhibitions/${ex._id}`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ title: 'Hacked' });
      expect(res.status).toBe(404);
      const del = await request(app)
        .delete(`/api/exhibitions/${ex._id}`)
        .set('Authorization', `Bearer ${other.token}`);
      expect(del.status).toBe(404);
      // The same as an id that does not exist at all
      const none = await request(app)
        .patch('/api/exhibitions/000000000000000000000000')
        .set('Authorization', `Bearer ${other.token}`)
        .send({ title: 'Hacked' });
      expect(none.status).toBe(404);
      expect(res.body.error).toEqual(none.body.error);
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

    // About 20 round trips to the database: the default 5 s timeout is sometimes too short on Atlas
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
    }, 20_000);

    it("forbids reading the usage of someone else's artwork (403)", async () => {
      const a = await registerUser('painter');
      const b = await registerUser('thief');
      const created = await upload(a.token, JPEG);
      const res = await request(app)
        .get(`/api/user-artworks/${created.body.id}/usage`)
        .set('Authorization', `Bearer ${b.token}`);
      expect(res.status).toBe(403);
    });

    describe('editing (original photo + settings)', () => {
      // A JPEG header that says 2000 x 1500 px (bigger than the 1024 px original may be)
      const BIG_JPEG = Buffer.concat([
        Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x05, 0xdc, 0x07, 0xd0]),
        Buffer.alloc(40, 1),
      ]);
      const ORIGINAL = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 7)]);
      const NEW_IMAGE = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(80, 9)]);

      const uploadWithOriginal = (token, original = ORIGINAL, type = 'image/jpeg') =>
        request(app)
          .post('/api/user-artworks')
          .set('Authorization', `Bearer ${token}`)
          .field('title', 'Editable')
          .field('styleMetObjectId', '1000')
          .field('brushSize', '5')
          .field('colorStrength', '0.6')
          .field('grain', '0.2')
          .attach('image', JPEG, { filename: 'art.jpg', contentType: 'image/jpeg' })
          .attach('original', original, { filename: 'original.jpg', contentType: type });
      const getOriginal = (token, id) => {
        const req = request(app).get(`/api/user-artworks/${id}/original`);
        return token ? req.set('Authorization', `Bearer ${token}`) : req;
      };
      const patch = (token, id) =>
        request(app).patch(`/api/user-artworks/${id}`).set('Authorization', `Bearer ${token}`);

      it('saves the original and settings, and only the owner can read the original', async () => {
        const owner = await registerUser('painter');
        const other = await registerUser('visitor');
        const admin = await makeAdmin('boss');
        const created = await uploadWithOriginal(owner.token);
        expect(created.status).toBe(201);
        expect(created.body).toMatchObject({
          hasOriginal: true,
          settings: { brushSize: 5, colorStrength: 0.6, grain: 0.2 },
        });
        expect(created.body.imageUrl).toMatch(/\/image\?v=\d+$/);

        const own = await getOriginal(owner.token, created.body.id);
        expect(own.status).toBe(200);
        expect(own.headers['cache-control']).toBe('private, no-store');
        expect(Buffer.compare(own.body, ORIGINAL)).toBe(0);
        expect((await getOriginal(other.token, created.body.id)).status).toBe(403);
        expect((await getOriginal(admin.token, created.body.id)).status).toBe(403);
        expect((await getOriginal(null, created.body.id)).status).toBe(401);
      });

      it('never sends the original from list or exhibition endpoints', async () => {
        const owner = await registerUser('painter');
        const created = await uploadWithOriginal(owner.token);
        const ex = await createExhibition(owner.token, [
          ...metItems(2),
          { source: 'user', userArtworkId: created.body.id, slot: 2 },
        ]);
        await publish(owner.token, ex._id);

        const mine = await request(app)
          .get('/api/user-artworks/mine')
          .set('Authorization', `Bearer ${owner.token}`);
        expect(mine.body.items[0].hasOriginal).toBe(true);
        expect(mine.body.items[0].original).toBeUndefined();
        expect(mine.body.items[0].image).toBeUndefined();

        const detail = await request(app).get(`/api/exhibitions/${ex._id}`);
        const item = detail.body.items.find((i) => i.artwork.source === 'user');
        expect(item.artwork.imageUrl).toBe(created.body.imageUrl);
        expect(JSON.stringify(detail.body)).not.toContain('"original"');
      });

      it('rejects an original that is not a JPEG, over 1 MB or over 1024 px (400)', async () => {
        const u = await registerUser('painter');
        const png = await uploadWithOriginal(u.token, Buffer.from('not a jpeg'), 'image/png');
        expect(png.status).toBe(400);
        const huge = Buffer.concat([JPEG, Buffer.alloc(1024 * 1024, 1)]);
        expect((await uploadWithOriginal(u.token, huge)).status).toBe(400);
        const big = await uploadWithOriginal(u.token, BIG_JPEG);
        expect(big.status).toBe(400);
        expect(big.body.error.message).toMatch(/1024 px/);
      });

      it('lets the owner replace the image and settings, keeping the id (others get 403)', async () => {
        const owner = await registerUser('painter');
        const other = await registerUser('visitor');
        const admin = await makeAdmin('boss');
        const created = await uploadWithOriginal(owner.token);
        const id = created.body.id;

        const forbidden = await patch(other.token, id).field('title', 'Mine now');
        expect(forbidden.status).toBe(403);
        expect((await patch(admin.token, id).field('title', 'Admin edit')).status).toBe(403);

        await new Promise((resolve) => setTimeout(resolve, 5)); // so updatedAt surely changes
        const edited = await patch(owner.token, id)
          .field('title', 'Edited')
          .field('brushSize', '3')
          .attach('image', NEW_IMAGE, { filename: 'art.jpg', contentType: 'image/jpeg' });
        expect(edited.status).toBe(200);
        expect(edited.body).toMatchObject({
          id,
          title: 'Edited',
          settings: { brushSize: 3, colorStrength: 0.6, grain: 0.2 },
        });
        expect(edited.body.imageUrl).not.toBe(created.body.imageUrl);

        const image = await request(app).get(`/api/user-artworks/${id}/image`);
        expect(Buffer.compare(image.body, NEW_IMAGE)).toBe(0);

        const notJpeg = await patch(owner.token, id).attach('image', Buffer.from('hello'), {
          filename: 'a.txt',
          contentType: 'text/plain',
        });
        expect(notJpeg.status).toBe(400);
      });

      it('lets an old artwork without an original change only its title', async () => {
        const owner = await registerUser('painter');
        const old = await upload(owner.token, JPEG);
        expect(old.body.hasOriginal).toBe(false);

        const image = await patch(owner.token, old.body.id).attach('image', NEW_IMAGE, {
          filename: 'art.jpg',
          contentType: 'image/jpeg',
        });
        expect(image.status).toBe(400);
        expect(image.body.error.code).toBe('NO_ORIGINAL');

        const title = await patch(owner.token, old.body.id).send({ title: 'Renamed' });
        expect(title.status).toBe(200);
        expect(title.body.title).toBe('Renamed');
        expect((await getOriginal(owner.token, old.body.id)).status).toBe(404);
      });

      it('deletes the original together with the artwork', async () => {
        const owner = await registerUser('painter');
        const created = await uploadWithOriginal(owner.token);
        const del = await request(app)
          .delete(`/api/user-artworks/${created.body.id}`)
          .set('Authorization', `Bearer ${owner.token}`);
        expect(del.status).toBe(204);
        expect((await getOriginal(owner.token, created.body.id)).status).toBe(404);
        const { UserArtwork } = await import('../models/UserArtwork.js');
        expect(await UserArtwork.collection.countDocuments({})).toBe(0);
      });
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

  describe('Admin', () => {
    const as = (token, req) => req.set('Authorization', `Bearer ${token}`);

    it('lets only admins delete users and unpublish exhibitions (403 otherwise)', async () => {
      const a = await registerUser('alice');
      const b = await registerUser('bob');
      const ex = await createExhibition(b.token);
      await publish(b.token, ex._id);
      expect(
        (await as(a.token, request(app).delete(`/api/admin/users/${b.user._id}`))).status
      ).toBe(403);
      const unpublish = await as(
        a.token,
        request(app).patch(`/api/admin/exhibitions/${ex._id}/unpublish`)
      );
      expect(unpublish.status).toBe(403);
    });

    it('deletes a user with everything they made, and fixes the counters', async () => {
      const admin = await makeAdmin('boss');
      const doomed = await registerUser('doomed');
      const keeper = await registerUser('keeper');

      const own = await createExhibition(doomed.token);
      await publish(doomed.token, own._id);
      const kept = await createExhibition(keeper.token);
      await publish(keeper.token, kept._id);
      await as(doomed.token, request(app).post(`/api/exhibitions/${kept._id}/like`));
      await as(doomed.token, request(app).post(`/api/exhibitions/${kept._id}/comments`)).send({
        text: 'Nice',
      });
      await upload(doomed.token, JPEG);

      const res = await as(admin.token, request(app).delete(`/api/admin/users/${doomed.user._id}`));
      expect(res.status).toBe(204);

      expect(await User.exists({ _id: doomed.user._id })).toBeNull();
      expect((await request(app).get(`/api/exhibitions/${own._id}`)).status).toBe(404);
      const after = await request(app).get(`/api/exhibitions/${kept._id}`);
      expect(after.body.likesCount).toBe(0);
      const comments = await request(app).get(`/api/exhibitions/${kept._id}/comments`);
      expect(comments.body.total).toBe(0);
      const { UserArtwork } = await import('../models/UserArtwork.js');
      expect(await UserArtwork.countDocuments({ owner: doomed.user._id })).toBe(0);
      // Logging in with the deleted account no longer works
      const login = await request(app)
        .post('/api/auth/login')
        .send({ email: 'doomed@test.dev', password: 'password123' });
      expect(login.status).toBe(401);
    }, 20_000);

    it('does not let an admin delete themselves, and never leaves the site without an admin', async () => {
      const first = await makeAdmin('first');
      const second = await makeAdmin('second');

      const self = await as(first.token, request(app).delete(`/api/admin/users/${first.user._id}`));
      expect(self.status).toBe(400);

      // Another admin can be deleted while one is left ...
      const other = await as(
        first.token,
        request(app).delete(`/api/admin/users/${second.user._id}`)
      );
      expect(other.status).toBe(204);
      expect(await User.countDocuments({ role: 'admin' })).toBe(1);
      // ... and the last one still cannot delete themselves
      const last = await as(first.token, request(app).delete(`/api/admin/users/${first.user._id}`));
      expect(last.status).toBe(400);
      expect(await User.countDocuments({ role: 'admin' })).toBe(1);
    });

    it('answers 404 for an unknown user and 400 for a bad id', async () => {
      const admin = await makeAdmin('boss');
      const unknown = await as(
        admin.token,
        request(app).delete('/api/admin/users/000000000000000000000000')
      );
      expect(unknown.status).toBe(404);
      const bad = await as(admin.token, request(app).delete('/api/admin/users/not-an-id'));
      expect(bad.status).toBe(400);
    });

    it('unpublishes an exhibition: back to draft, not featured, hidden from others', async () => {
      const admin = await makeAdmin('boss');
      const curator = await registerUser('curator');
      const ex = await createExhibition(curator.token);
      await publish(curator.token, ex._id);
      await as(admin.token, request(app).patch(`/api/admin/exhibitions/${ex._id}/featured`)).send({
        featured: true,
      });

      const res = await as(
        admin.token,
        request(app).patch(`/api/admin/exhibitions/${ex._id}/unpublish`)
      );
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'draft', featured: false });

      expect((await request(app).get(`/api/exhibitions/${ex._id}`)).status).toBe(404);
      const list = await request(app).get('/api/exhibitions');
      expect(list.body.total).toBe(0);
      // The curator still has it and can publish it again
      const own = await as(curator.token, request(app).get(`/api/exhibitions/${ex._id}`));
      expect(own.body.status).toBe('draft');
      expect((await publish(curator.token, ex._id)).status).toBe(200);

      // A draft cannot be unpublished; an unknown id is 404
      await as(admin.token, request(app).patch(`/api/admin/exhibitions/${ex._id}/unpublish`));
      const again = await as(
        admin.token,
        request(app).patch(`/api/admin/exhibitions/${ex._id}/unpublish`)
      );
      expect(again.status).toBe(400);
      const unknown = await as(
        admin.token,
        request(app).patch('/api/admin/exhibitions/000000000000000000000000/unpublish')
      );
      expect(unknown.status).toBe(404);
    }, 20_000);
  });

  describe('Curators (/api/curators/:username)', () => {
    it('shows the curator and only their published exhibitions, without private data', async () => {
      const { token } = await registerUser('selin');
      const shown = await createExhibition(token);
      await publish(token, shown._id);
      await createExhibition(token); // a draft: never listed
      const other = await registerUser('other');
      await publish(other.token, (await createExhibition(other.token))._id);

      const res = await request(app).get('/api/curators/selin');
      expect(res.status).toBe(200);
      expect(res.body.curator).toEqual({
        username: 'selin',
        bio: '',
        memberSince: expect.any(String),
      });
      expect(res.body.exhibitions.total).toBe(1);
      expect(res.body.exhibitions.items.map((e) => e._id)).toEqual([shown._id]);
      expect(res.body.exhibitions.items[0].status).toBe('published');
      expect(res.body.exhibitions.items[0].owner.username).toBe('selin');
      // Nothing private anywhere in the answer
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('@test.dev');
      expect(text).not.toContain('passwordHash');
      expect(text).not.toContain('"role"');
      expect(text).not.toContain('"email"');
    });

    it('lists no drafts even when the owner asks, and pages the list', async () => {
      const { token } = await registerUser('selin');
      for (let i = 0; i < 3; i += 1) await publish(token, (await createExhibition(token))._id);
      await createExhibition(token);

      const res = await request(app)
        .get('/api/curators/selin?page=2&limit=2')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.exhibitions).toMatchObject({ total: 3, page: 2, limit: 2 });
      expect(res.body.exhibitions.items).toHaveLength(1);
    }, 20_000);

    it('shows a curator with no published exhibitions as an empty list', async () => {
      const { token } = await registerUser('selin');
      await createExhibition(token);
      const res = await request(app).get('/api/curators/selin');
      expect(res.status).toBe(200);
      expect(res.body.exhibitions).toMatchObject({ items: [], total: 0 });
    });

    it('answers 404 for an unknown username', async () => {
      const res = await request(app).get('/api/curators/nobody-here');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('Account (/api/users/me)', () => {
    const as = (token, req) => req.set('Authorization', `Bearer ${token}`);
    const react = (token, exhibitionId, itemKey, type = 'moving') =>
      as(
        token,
        request(app).post(
          `/api/exhibitions/${exhibitionId}/items/${encodeURIComponent(itemKey)}/reactions`
        )
      ).send({ type });

    it('returns the profile with counts and never the password hash', async () => {
      const u = await registerUser('painter');
      const ex = await createExhibition(u.token);
      await publish(u.token, ex._id);
      await createExhibition(u.token);
      await upload(u.token, JPEG);

      const res = await as(u.token, request(app).get('/api/users/me'));
      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({ username: 'painter', email: 'painter@test.dev' });
      expect(res.body.user.createdAt).toBeTruthy();
      expect(res.body.stats).toEqual({ exhibitions: 2, publishedExhibitions: 1, photos: 1 });
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    });

    it('needs a login (401)', async () => {
      expect((await request(app).get('/api/users/me')).status).toBe(401);
    });

    it('changes the username, with the register rules and 409 for a taken one', async () => {
      const u = await registerUser('painter');
      await registerUser('taken');

      const ok = await as(u.token, request(app).patch('/api/users/me')).send({
        username: ' renamed ',
      });
      expect(ok.status).toBe(200);
      expect(ok.body.user.username).toBe('renamed');

      const short = await as(u.token, request(app).patch('/api/users/me')).send({ username: 'ab' });
      expect(short.status).toBe(400);
      expect(short.body.error.details[0].path).toBe('username');

      const dup = await as(u.token, request(app).patch('/api/users/me')).send({
        username: 'taken',
      });
      expect(dup.status).toBe(409);
      expect(dup.body.error.details[0].path).toBe('username');
    });

    it('changes the password only with the right current password', async () => {
      const u = await registerUser('painter');
      const url = '/api/users/me/password';

      const wrong = await as(u.token, request(app).patch(url)).send({
        currentPassword: 'not-my-password',
        newPassword: 'brandnew123',
      });
      expect(wrong.status).toBe(400);
      expect(wrong.body.error.details).toEqual([
        { path: 'currentPassword', message: 'Current password is incorrect' },
      ]);

      const short = await as(u.token, request(app).patch(url)).send({
        currentPassword: 'password123',
        newPassword: 'short',
      });
      expect(short.status).toBe(400);

      const ok = await as(u.token, request(app).patch(url)).send({
        currentPassword: 'password123',
        newPassword: 'brandnew123',
      });
      expect(ok.status).toBe(204);

      const login = (password) =>
        request(app).post('/api/auth/login').send({ email: 'painter@test.dev', password });
      expect((await login('password123')).status).toBe(401);
      expect((await login('brandnew123')).status).toBe(200);
    });

    it('does not delete the account with a wrong password', async () => {
      const u = await registerUser('painter');
      const res = await as(u.token, request(app).delete('/api/users/me')).send({
        password: 'nope',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].path).toBe('password');
      expect(await User.exists({ _id: u.user._id })).toBeTruthy();
    });

    it('does not let the last admin delete their account', async () => {
      const admin = await makeAdmin('boss');
      const res = await as(admin.token, request(app).delete('/api/users/me')).send({
        password: 'password123',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('LAST_ADMIN');

      // With a second admin it works
      await makeAdmin('boss2');
      const again = await as(admin.token, request(app).delete('/api/users/me')).send({
        password: 'password123',
      });
      expect(again.status).toBe(204);
    });

    // About 25 requests to the database: more than the default 5 s on Atlas
    it('deletes everything the user made and lowers the counters of what they liked', async () => {
      const { Comment } = await import('../models/Comment.js');
      const { Exhibition } = await import('../models/Exhibition.js');
      const { Like } = await import('../models/Like.js');
      const { Reaction } = await import('../models/Reaction.js');
      const { UserArtwork } = await import('../models/UserArtwork.js');

      const leaving = await registerUser('leaving');
      const staying = await registerUser('staying');

      // The leaving user's published exhibition with their photo; the other user likes, comments, reacts
      const photo = await upload(leaving.token, JPEG);
      const theirs = await createExhibition(leaving.token, [
        ...metItems(2),
        { source: 'user', userArtworkId: photo.body.id, slot: 2 },
      ]);
      expect((await publish(leaving.token, theirs._id)).status).toBe(200);
      await as(staying.token, request(app).post(`/api/exhibitions/${theirs._id}/like`));
      await as(staying.token, request(app).post(`/api/exhibitions/${theirs._id}/comments`)).send({
        text: 'Lovely',
      });
      await react(staying.token, theirs._id, `user:${photo.body.id}`);

      // The other user's exhibition, which the leaving user likes, comments on and reacts to
      const mine = await createExhibition(staying.token);
      await publish(staying.token, mine._id);
      await as(leaving.token, request(app).post(`/api/exhibitions/${mine._id}/like`));
      await as(staying.token, request(app).post(`/api/exhibitions/${mine._id}/like`));
      await as(leaving.token, request(app).post(`/api/exhibitions/${mine._id}/comments`)).send({
        text: 'Nice',
      });
      await as(staying.token, request(app).post(`/api/exhibitions/${mine._id}/comments`)).send({
        text: 'Thanks',
      });
      await react(leaving.token, mine._id, 'met:1000', 'surprising');
      await react(staying.token, mine._id, 'met:1001');
      expect((await Exhibition.findById(mine._id)).likesCount).toBe(2);

      const del = await as(leaving.token, request(app).delete('/api/users/me')).send({
        password: 'password123',
      });
      expect(del.status).toBe(204);

      // Gone: the user, their exhibition with all its activity, their photo, their activity elsewhere
      expect(await User.exists({ _id: leaving.user._id })).toBeNull();
      expect(await Exhibition.exists({ _id: theirs._id })).toBeNull();
      expect(await UserArtwork.countDocuments({ owner: leaving.user._id })).toBe(0);
      expect(await Like.countDocuments({ exhibition: theirs._id })).toBe(0);
      expect(await Comment.countDocuments({ exhibition: theirs._id })).toBe(0);
      expect(await Reaction.countDocuments({ exhibition: theirs._id })).toBe(0);
      expect(await Like.countDocuments({ user: leaving.user._id })).toBe(0);
      expect(await Comment.countDocuments({ author: leaving.user._id })).toBe(0);
      expect(await Reaction.countDocuments({ voterKey: `u:${leaving.user._id}` })).toBe(0);

      // Kept: the other user's exhibition and activity, with the like counter one lower
      const kept = await Exhibition.findById(mine._id);
      expect(kept.likesCount).toBe(1);
      expect(await Like.countDocuments({ exhibition: mine._id })).toBe(1);
      expect(await Comment.countDocuments({ exhibition: mine._id })).toBe(1);
      expect(await Reaction.countDocuments({ exhibition: mine._id })).toBe(1);

      // The old token no longer works
      expect((await as(leaving.token, request(app).get('/api/users/me'))).status).toBe(401);
    }, 20_000);
  });
});
