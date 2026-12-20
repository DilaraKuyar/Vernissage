import { describe, expect, it } from 'vitest';
import { formatNotification } from '../services/notifications.js';

const actor = { _id: 'u1', username: 'miray', avatar: { updatedAt: null } };

describe('formatNotification', () => {
  it('formats all 6 notification types with readable copy and target links', () => {
    const follow = formatNotification({
      _id: 'n1',
      type: 'follow',
      read: false,
      createdAt: '2026-12-20T00:00:00Z',
      actor,
    });
    expect(follow.text).toBe('miray started following you');
    expect(follow.link).toBe('/curators/miray');

    const comment = formatNotification({
      _id: 'n2',
      type: 'comment',
      read: false,
      createdAt: '2026-12-20T00:00:00Z',
      actor,
      exhibition: { _id: 'ex1', title: 'Golden Hour' },
      message: 'Beautiful curation!',
    });
    expect(comment.text).toBe('miray commented on “Golden Hour”');
    expect(comment.excerpt).toBe('Beautiful curation!');
    expect(comment.link).toBe('/exhibitions/ex1');

    const exLike = formatNotification({
      _id: 'n3',
      type: 'exhibition_like',
      read: true,
      createdAt: '2026-12-20T00:00:00Z',
      actor,
      exhibition: { _id: 'ex1', title: 'Golden Hour' },
    });
    expect(exLike.text).toBe('miray liked your exhibition “Golden Hour”');
    expect(exLike.link).toBe('/exhibitions/ex1');

    const colLike = formatNotification({
      _id: 'n4',
      type: 'collection_like',
      read: false,
      createdAt: '2026-12-20T00:00:00Z',
      actor,
      userCollection: { _id: 'col1', name: 'Sea Studies' },
    });
    expect(colLike.text).toBe('miray liked your collection “Sea Studies”');
    expect(colLike.link).toBe('/collections/col1');

    const newEx = formatNotification({
      _id: 'n5',
      type: 'new_exhibition',
      read: false,
      createdAt: '2026-12-20T00:00:00Z',
      actor,
      exhibition: { _id: 'ex2', title: 'Winter Light' },
    });
    expect(newEx.text).toBe('miray published a new exhibition: “Winter Light”');
    expect(newEx.link).toBe('/exhibitions/ex2');

    const invite = formatNotification({
      _id: 'n6',
      type: 'private_invite',
      read: false,
      createdAt: '2026-12-20T00:00:00Z',
      actor,
      exhibition: { _id: 'ex3', title: 'Secret Salon' },
    });
    expect(invite.text).toBe('miray invited you to the private exhibition “Secret Salon”');
    expect(invite.link).toBe('/exhibitions/ex3');
  });
});
