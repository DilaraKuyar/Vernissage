// The validators must answer with our own, readable messages, never zod's default wording. The same
// checks pass on zod 3 and zod 4, so they also guard the upgrade.
import { describe, expect, it } from 'vitest';
import {
  featuredSchema,
  idParamsSchema,
  roleSchema,
  usersQuerySchema,
} from '../validators/admin.js';
import { registerSchema } from '../validators/auth.js';
import {
  imageQuerySchema,
  metObjectIdParamSchema,
  searchQuerySchema,
} from '../validators/collection.js';
import { commentBodySchema, commentListQuerySchema } from '../validators/comments.js';
import { curatorQuerySchema } from '../validators/curators.js';
import {
  createExhibitionSchema,
  listExhibitionsQuerySchema,
  reactionBodySchema,
  updateExhibitionSchema,
} from '../validators/exhibitions.js';
import { updateUserArtworkSchema, uploadUserArtworkSchema } from '../validators/userArtworks.js';
import { changePasswordSchema, deleteMeSchema } from '../validators/users.js';

// Words from zod's built-in messages (zod 3 and zod 4)
const ZOD_DEFAULT =
  /\b(Expected|Required|Invalid input|Invalid option|Invalid enum|Too small|Too big|received|String must|Number must|Array must)\b/;

function messages(schema, value) {
  const result = schema.safeParse(value);
  expect(result.success).toBe(false);
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
}

function expectOwnMessages(schema, value) {
  const found = messages(schema, value);
  for (const [path, message] of Object.entries(found)) {
    expect(message, `message for "${path}"`).not.toMatch(ZOD_DEFAULT);
  }
  return found;
}

describe('validator messages', () => {
  it('explains exhibition title, text, theme and status errors', () => {
    expect(messages(createExhibitionSchema, { title: 'ab' })).toEqual({
      title: 'Title must be at least 3 characters.',
    });
    expect(messages(createExhibitionSchema, { title: 'x'.repeat(81) }).title).toBe(
      'Title must be at most 80 characters.'
    );
    expect(messages(createExhibitionSchema, {}).title).toBe('Title is required.');
    expect(messages(createExhibitionSchema, { title: 42 }).title).toBe('Title is required.');
    expect(
      expectOwnMessages(updateExhibitionSchema, {
        description: 'x'.repeat(1001),
        roomTheme: 'pink',
        status: 'hidden',
        coverMetObjectId: -1,
      })
    ).toEqual({
      description: "The curator's text must be at most 1000 characters.",
      roomTheme: 'Room theme must be white, dark or warm.',
      status: 'Status must be draft or published.',
      coverMetObjectId: 'Invalid cover artwork.',
    });
  });

  it('explains item errors', () => {
    const found = expectOwnMessages(createExhibitionSchema, {
      title: 'Fine title',
      items: [
        { source: 'met', metObjectId: 1, slot: 12, wallText: 'x'.repeat(501) },
        { source: 'nowhere', slot: 'a' },
        { source: 'met', metObjectId: 'one', slot: 1 },
      ],
    });
    expect(found['items.0.slot']).toBe('Places go from 1 to 12.');
    expect(found['items.0.wallText']).toBe('Wall text must be at most 500 characters.');
    expect(found['items.1.source']).toBe('An artwork must come from the Met or your photos.');
    expect(found['items.1.slot']).toBe('Each artwork needs a place on the wall.');
    expect(found['items.2.metObjectId']).toBe('Invalid Met artwork id.');

    // Both problems are on "items", so read every issue, not one per path
    const twice = createExhibitionSchema.safeParse({
      title: 'Fine title',
      items: [
        { source: 'met', metObjectId: 1, slot: 0 },
        { source: 'met', metObjectId: 1, slot: 0 },
      ],
    });
    expect(twice.error.issues.map((i) => i.message)).toEqual(
      expect.arrayContaining(['Place 1 is used twice.', 'The same artwork is used twice.'])
    );
    expect(
      expectOwnMessages(createExhibitionSchema, { title: 'Fine title', items: 'none' }).items
    ).toBe('The artworks must be a list.');
  });

  it('explains photo errors', () => {
    expect(
      expectOwnMessages(uploadUserArtworkSchema, {
        title: '   ',
        styleMetObjectId: 'abc',
        width: '-3',
        brushSize: '9',
        colorStrength: '2',
        grain: 'lots',
      })
    ).toEqual({
      title: 'Give your painting a title.',
      styleMetObjectId: 'Choose a style painting.',
      width: 'Width must be a whole number above 0.',
      brushSize: 'Brush size must be between 2 and 6.',
      colorStrength: 'Color transfer must be between 0 and 1.',
      grain: 'Canvas texture must be between 0 and 1.',
    });
    expect(messages(uploadUserArtworkSchema, {}).title).toBe('Give your painting a title.');
    expect(expectOwnMessages(updateUserArtworkSchema, { title: 'x'.repeat(81) }).title).toBe(
      'Title must be at most 80 characters.'
    );
  });

  it('explains admin, comment, reaction and account errors', () => {
    expect(expectOwnMessages(roleSchema, { role: 'king' }).role).toBe(
      'Role must be user or admin.'
    );
    expect(expectOwnMessages(featuredSchema, { featured: 'yes' }).featured).toBe(
      'Featured must be true or false.'
    );
    expect(expectOwnMessages(idParamsSchema, { id: 'nope' }).id).toBe('Invalid id.');
    expect(expectOwnMessages(commentBodySchema, { text: '  ' }).text).toBe(
      'Write a comment first.'
    );
    expect(expectOwnMessages(commentBodySchema, {}).text).toBe('Write a comment first.');
    expect(expectOwnMessages(commentBodySchema, { text: 'x'.repeat(501) }).text).toBe(
      'A comment can have at most 500 characters.'
    );
    expect(expectOwnMessages(reactionBodySchema, { type: 'angry' }).type).toMatch(
      /^Reaction must be one of: /
    );
    expectOwnMessages(registerSchema, {});
    expectOwnMessages(registerSchema, { username: 5, email: 'not-an-email', password: 'short' });
    expectOwnMessages(changePasswordSchema, {});
    expectOwnMessages(deleteMeSchema, {});
  });

  it('explains bad query values', () => {
    for (const schema of [
      listExhibitionsQuerySchema,
      usersQuerySchema,
      commentListQuerySchema,
      curatorQuerySchema,
    ]) {
      const found = expectOwnMessages(schema, { page: '0', limit: '1000' });
      expect(found.page).toBe('Page must be 1 or more.');
      expect(found.limit).toMatch(/^Limit must be at most \d+\.$/);
    }
    expect(expectOwnMessages(listExhibitionsQuerySchema, { sort: 'oldest' }).sort).toBe(
      'Sort must be newest or popular.'
    );
    expectOwnMessages(searchQuerySchema, { q: '', departmentId: 'x', isHighlight: 'maybe' });
    expectOwnMessages(imageQuerySchema, { size: 'huge' });
    expectOwnMessages(metObjectIdParamSchema, { metObjectId: 'abc' });
  });
});
