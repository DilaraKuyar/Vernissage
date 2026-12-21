// Unit tests for how metService handles the Met's firewall (403), with a fake fetch:
// no request ever goes to the real Met API and no database is needed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Our Artwork cache (MongoDB) is replaced by a Map that is emptied before every test
const saved = vi.hoisted(() => new Map());
vi.mock('../models/Artwork.js', () => ({
  Artwork: {
    findOne: async ({ metObjectId }) => saved.get(metObjectId) ?? null,
    findOneAndUpdate: async ({ metObjectId }, doc) => {
      saved.set(metObjectId, { ...doc, metObjectId });
      return saved.get(metObjectId);
    },
    updateOne: async ({ metObjectId }, { $set }) => {
      saved.set(metObjectId, { metObjectId, ...saved.get(metObjectId), ...$set });
    },
  },
}));

const BLOCKED = {
  statusCode: 503,
  code: 'UPSTREAM_BLOCKED',
  message: 'The Met is limiting requests right now. Please try again in a minute.',
};

const imageUrl = (id) => `https://images.metmuseum.org/CRDImages/${id}.jpg`;
const usable = (id) => ({
  objectID: id,
  title: `Artwork ${id}`,
  isPublicDomain: true,
  primaryImageSmall: imageUrl(id),
  primaryImage: imageUrl(id),
});

// The parts of a fetch Response that metService reads
function fakeResponse(status, { body = {}, url = '', contentType = 'application/json' } = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    url,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? contentType : null) },
    json: async () => body,
    arrayBuffer: async () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer,
  };
}

const json = (status, body) => fakeResponse(status, { body });
const image = (url) => fakeResponse(200, { url, contentType: 'image/jpeg' });

// A fake Met: routes = { search: body, objects: { id: status | body }, images: { id: status } }
function fakeMet({ search = { total: 0, objectIDs: [] }, objects = {}, images = {} } = {}) {
  return async (input) => {
    const url = String(input);
    if (url.includes('/v1.1/search'))
      return typeof search === 'number' ? json(search) : json(200, search);
    if (url.includes('/v1/departments')) return json(200, { departments: [] });
    const objectId = url.match(/\/v1\/objects\/(\d+)/)?.[1];
    if (objectId) {
      const answer = objects[objectId] ?? 404;
      return typeof answer === 'number' ? json(answer) : json(200, answer);
    }
    const imageId = url.match(/CRDImages\/(\d+)\.jpg/)?.[1];
    if (imageId) return images[imageId] ? json(images[imageId]) : image(url);
    return json(404);
  };
}

let met;
let fetchMock;
const fetchedUrls = () => fetchMock.mock.calls.map(([input]) => String(input));

// Moves the clock the block uses (Date.now) forward without waiting
function moveClock(ms) {
  const now = Date.now() + ms;
  vi.spyOn(Date, 'now').mockReturnValue(now);
}

beforeEach(async () => {
  // A fresh metService (and caches) for every test, so one test's block does not leak into the next
  vi.resetModules();
  saved.clear();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  met = await import('../services/metService.js');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('metService when the Met answers 403', () => {
  it('starts a block at once, without trying again', async () => {
    fetchMock.mockImplementation(fakeMet({ objects: { 1: 403 } }));

    const started = Date.now();
    await expect(met.getObject(1)).rejects.toMatchObject(BLOCKED);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(Date.now() - started).toBeLessThan(1000); // no 1.5 s retry wait
    expect(met.isMetBlocked()).toBe(true);
  });

  it('sends no request to the Met while the block lasts', async () => {
    fetchMock.mockImplementation(fakeMet({ objects: { 1: 403, 2: usable(2) } }));
    await expect(met.getObject(1)).rejects.toMatchObject(BLOCKED);

    await expect(met.getObject(2)).rejects.toMatchObject(BLOCKED);
    await expect(met.getDepartments()).rejects.toMatchObject(BLOCKED);
    await expect(met.search({ q: 'sea', page: 1, limit: 20 })).rejects.toMatchObject(BLOCKED);
    await expect(met.getImage(2)).rejects.toMatchObject(BLOCKED);

    expect(fetchMock).toHaveBeenCalledTimes(1); // only the first 403
  });

  it('still serves cached artworks, searches and images during the block', async () => {
    fetchMock.mockImplementation(
      fakeMet({ search: { total: 1, objectIDs: [10] }, objects: { 10: usable(10), 11: 403 } })
    );
    const before = await met.search({ q: 'sea', page: 1, limit: 20 });
    await met.getImage(10);
    await expect(met.getObject(11)).rejects.toMatchObject(BLOCKED);
    const callsAtBlock = fetchMock.mock.calls.length;

    const again = await met.search({ q: 'sea', page: 1, limit: 20 });
    const artwork = await met.getObject(10);
    const cachedImage = await met.getImage(10);

    expect(again).toEqual(before);
    expect(artwork.metObjectId).toBe(10);
    expect(cachedImage.contentType).toBe('image/jpeg');
    expect(fetchMock).toHaveBeenCalledTimes(callsAtBlock);
  });

  it('marks a search as incomplete instead of dropping blocked artworks silently', async () => {
    fetchMock.mockImplementation(
      fakeMet({
        search: { total: 120, objectIDs: [1, 2, 3, 4] },
        objects: { 1: usable(1), 2: { ...usable(2), isPublicDomain: false }, 3: 403, 4: usable(4) },
      })
    );

    const result = await met.search({ q: 'sea', page: 1, limit: 20 });

    // 1 is shown; 2 (not public domain) is skipped silently; 3 got the 403 and 4 waited in the
    // queue, so it was never sent: both count as "couldn't be loaded"
    expect(result.items.map((a) => a.metObjectId)).toEqual([1]);
    expect(result).toMatchObject({ total: 120, incomplete: true, unavailableCount: 2 });
    expect(fetchedUrls().some((url) => url.endsWith('/objects/4'))).toBe(false);
  });

  it('leaves out "incomplete" when only unusable artworks were skipped', async () => {
    fetchMock.mockImplementation(
      fakeMet({
        search: { total: 2, objectIDs: [1, 2] },
        objects: { 1: usable(1), 2: { ...usable(2), primaryImageSmall: '' } },
      })
    );

    const result = await met.search({ q: 'sea', page: 1, limit: 20 });

    expect(result.items).toHaveLength(1);
    expect(result).not.toHaveProperty('incomplete');
    expect(result).not.toHaveProperty('unavailableCount');
  });

  it('answers a search with 503 when the block kept every artwork from loading', async () => {
    fetchMock.mockImplementation(
      fakeMet({ search: { total: 50, objectIDs: [5, 6] }, objects: { 5: 403, 6: usable(6) } })
    );

    await expect(met.search({ q: 'sea', page: 1, limit: 20 })).rejects.toMatchObject(BLOCKED);
  });

  it('answers 503 when the search request itself is blocked, and does not cache it', async () => {
    fetchMock.mockImplementation(fakeMet({ search: 403 }));
    await expect(met.search({ q: 'sea', page: 1, limit: 20 })).rejects.toMatchObject(BLOCKED);

    // After the block the same search goes to the Met again (nothing wrong was cached)
    moveClock(61_000);
    fetchMock.mockImplementation(
      fakeMet({ search: { total: 1, objectIDs: [7] }, objects: { 7: usable(7) } })
    );
    const result = await met.search({ q: 'sea', page: 1, limit: 20 });
    expect(result.items).toHaveLength(1);
  });

  it('starts the block when the image server answers 403 too', async () => {
    fetchMock.mockImplementation(fakeMet({ objects: { 9: usable(9) }, images: { 9: 403 } }));

    await expect(met.getImage(9)).rejects.toMatchObject(BLOCKED);
    expect(met.isMetBlocked()).toBe(true);
  });

  it('keeps the loaded artworks of an exhibition; 503 only when all of them are blocked', async () => {
    fetchMock.mockImplementation(fakeMet({ objects: { 1: usable(1), 2: 403 } }));
    const some = await met.getObjects([1, 2]);
    expect(some.map((a) => a.metObjectId)).toEqual([1]);

    await expect(met.getObjects([3, 4])).rejects.toMatchObject(BLOCKED);
  });

  it('talks to the Met again after 60 seconds', async () => {
    fetchMock.mockImplementation(fakeMet({ objects: { 1: 403 } }));
    await expect(met.getObject(1)).rejects.toMatchObject(BLOCKED);

    moveClock(59_000);
    await expect(met.getObject(1)).rejects.toMatchObject(BLOCKED);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    moveClock(2_000); // 61 s after the 403
    fetchMock.mockImplementation(fakeMet({ objects: { 1: usable(1) } }));
    const artwork = await met.getObject(1);
    expect(artwork.metObjectId).toBe(1);
    expect(met.isMetBlocked()).toBe(false);
  });
});

describe('metService for other errors', () => {
  it('still tries 429 and server errors once more', async () => {
    let calls = 0;
    fetchMock.mockImplementation(async (input) => {
      calls += 1;
      return calls === 1 ? json(500) : fakeMet({ objects: { 3: usable(3) } })(input);
    });

    const artwork = await met.getObject(3);

    expect(artwork.metObjectId).toBe(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(met.isMetBlocked()).toBe(false);
  });

  it('accepts redirects to numbered Met image mirrors (e.g. images2.metmuseum.org) and rejects foreign hosts', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/objects/437878')) return json(200, usable(437878));
      if (url.includes('/v1/objects/437879')) return json(200, usable(437879));
      if (url.includes('437878.jpg')) {
        return image('https://images2.metmuseum.org/CRDImages/437878.jpg');
      }
      if (url.includes('437879.jpg')) {
        return image('https://evil.example.com/437879.jpg');
      }
      return json(404);
    });

    const okImg = await met.getImage(437878, 'small');
    expect(okImg.contentType).toBe('image/jpeg');

    await expect(met.getImage(437879, 'small')).rejects.toMatchObject({
      statusCode: 502,
      code: 'UPSTREAM_ERROR',
    });
  });
});

describe('metService and artworks we cannot use', () => {
  const notPublic = (id) => ({ ...usable(id), isPublicDomain: false });
  const noImage = (id) => ({ ...usable(id), primaryImageSmall: '' });

  it('remembers them, so the Met is asked about each one only once', async () => {
    fetchMock.mockImplementation(
      fakeMet({
        search: { total: 4, objectIDs: [1, 2, 3, 4] },
        objects: { 1: usable(1), 2: notPublic(2), 3: noImage(3) }, // 4: not found (404)
      })
    );

    const result = await met.search({ q: 'sea', page: 1, limit: 20 });
    expect(result.items.map((a) => a.metObjectId)).toEqual([1]);
    expect(result).not.toHaveProperty('incomplete');
    expect(fetchMock).toHaveBeenCalledTimes(5); // the search + 4 artworks

    // Another search with the same artworks: only the search itself goes to the Met
    const again = await met.search({ q: 'ocean', page: 1, limit: 20 });
    expect(again.items.map((a) => a.metObjectId)).toEqual([1]);
    expect(fetchMock).toHaveBeenCalledTimes(6);

    // They don't show up anywhere else either, still without asking the Met
    await expect(met.getObject(2)).rejects.toMatchObject({ statusCode: 404 });
    await expect(met.getImage(3)).rejects.toMatchObject({ statusCode: 404 });
    expect(await met.getObjects([1, 2, 3, 4])).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(6);

    // Only the mark is kept, not the details of a copyrighted artwork
    expect(saved.get(2)).toEqual({
      metObjectId: 2,
      usable: false,
      isPublicDomain: false,
      fetchedAt: expect.any(Date),
    });
  });

  it('asks the Met again after 30 days', async () => {
    fetchMock.mockImplementation(fakeMet({ objects: { 5: notPublic(5) } }));
    await expect(met.getObject(5)).rejects.toMatchObject({ statusCode: 404 });

    moveClock(31 * 24 * 60 * 60 * 1000);
    fetchMock.mockImplementation(fakeMet({ objects: { 5: usable(5) } }));
    const artwork = await met.getObject(5);

    expect(artwork).toMatchObject({ metObjectId: 5, usable: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
