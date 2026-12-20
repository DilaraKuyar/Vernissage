import { describe, expect, it } from 'vitest';
import { buildFeedItems } from '../controllers/social.js';

const alice = { _id: 'u1', username: 'alice', bio: 'Curator', avatar: { updatedAt: null } };

describe('buildFeedItems (activity feed aggregation & privacy)', () => {
  it('merges public exhibitions, public collections, likes, and comments in reverse chronological order', () => {
    const items = buildFeedItems({
      exhibitions: [
        {
          _id: 'ex-pub',
          title: 'Public Show',
          status: 'published',
          visibility: 'public',
          publishedAt: '2026-12-10T10:00:00Z',
          owner: alice,
          items: [1, 2, 3],
          likesCount: 4,
        },
        {
          _id: 'ex-priv',
          title: 'Private Show',
          status: 'published',
          visibility: 'private',
          publishedAt: '2026-12-15T10:00:00Z',
          owner: alice,
          items: [1, 2, 3],
        },
        {
          _id: 'ex-unlisted',
          title: 'Unlisted Show',
          status: 'published',
          visibility: 'unlisted',
          publishedAt: '2026-12-16T10:00:00Z',
          owner: alice,
          items: [1, 2, 3],
        },
      ],
      collections: [
        {
          _id: 'col-pub',
          name: 'Golden Landscapes',
          visibility: 'public',
          updatedAt: '2026-12-12T10:00:00Z',
          owner: alice,
          items: [{ metObjectId: 101 }],
        },
        {
          _id: 'col-priv',
          name: 'Secret Board',
          visibility: 'private',
          updatedAt: '2026-12-18T10:00:00Z',
          owner: alice,
          items: [{ metObjectId: 102 }],
        },
      ],
      likes: [
        {
          _id: 'like-1',
          createdAt: '2026-12-13T10:00:00Z',
          user: alice,
          exhibition: { _id: 'ex-other', title: 'Other Public', status: 'published', visibility: 'public' },
        },
        {
          _id: 'like-priv',
          createdAt: '2026-12-19T10:00:00Z',
          user: alice,
          exhibition: { _id: 'ex-secret', title: 'Secret', status: 'published', visibility: 'private' },
        },
      ],
      comments: [
        {
          _id: 'c-1',
          createdAt: '2026-12-14T10:00:00Z',
          author: alice,
          text: 'Wonderful composition!',
          exhibition: { _id: 'ex-other', title: 'Other Public', status: 'published' },
        },
      ],
    });

    // Private/unlisted exhibitions and private collections are excluded completely
    expect(items.map((i) => i.id)).toEqual([
      'comment:c-1',
      'like:like-1',
      'collection:col-pub',
      'exhibition:ex-pub',
    ]);
  });

  it('filters feed events by type', () => {
    const sample = {
      exhibitions: [
        { _id: 'e1', title: 'Show', status: 'published', publishedAt: '2026-12-10T00:00:00Z', owner: alice, items: [] },
      ],
      collections: [
        { _id: 'c1', name: 'Board', visibility: 'public', updatedAt: '2026-12-11T00:00:00Z', owner: alice, items: [] },
      ],
      likes: [
        { _id: 'l1', createdAt: '2026-12-12T00:00:00Z', user: alice, exhibition: { _id: 'e1', title: 'Show', status: 'published' } },
      ],
      comments: [],
    };

    expect(buildFeedItems({ ...sample, type: 'exhibition' })).toHaveLength(1);
    expect(buildFeedItems({ ...sample, type: 'collection' })).toHaveLength(1);
    expect(buildFeedItems({ ...sample, type: 'interaction' }).map((i) => i.type)).toEqual(['like']);
  });
});
