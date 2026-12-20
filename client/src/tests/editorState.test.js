// Unit tests for exhibition editor state, placement/swap logic, validation, and payload mapping.
import { describe, expect, it } from 'vitest';
import { SLOTS } from '../config/roomLayout.js';
import {
  LIMITS,
  SLOTS_BY_WALL,
  artworkKey,
  emptyEditor,
  fromExhibition,
  fromUserArtwork,
  moveItem,
  placeArtwork,
  placeLabel,
  placedItems,
  removeItem,
  slotOf,
  slotOffset,
  toEditorErrors,
  toPayload,
  toPreviewExhibition,
  validateEditor,
  wallOf,
  withUpdatedArtwork,
  withoutUserArtwork,
} from '../utils/editorState.js';

const metA = { source: 'met', metObjectId: 101, title: 'Sunflowers', artist: 'Van Gogh' };
const metB = { source: 'met', metObjectId: 202, title: 'Wave', artist: 'Hokusai' };
const userA = fromUserArtwork(
  { id: 'u1', title: 'My Studio Painting', hasOriginal: true, styleMetObjectId: 101 },
  'dilara'
);

describe('editorState constructors & artwork helpers', () => {
  it('creates an empty editor state', () => {
    expect(emptyEditor()).toEqual({
      title: '',
      description: '',
      roomTheme: 'white',
      visibility: 'public',
      coverMetObjectId: null,
      items: {},
    });
  });

  it('converts an API exhibition into editor state', () => {
    const state = fromExhibition({
      title: 'Golden Hour',
      description: 'Warm light',
      roomTheme: 'warm',
      coverMetObjectId: 101,
      items: [
        { slot: 2, artwork: metA, wallText: 'Centerpiece' },
        { slot: 5, artwork: userA },
      ],
    });
    expect(state.title).toBe('Golden Hour');
    expect(state.roomTheme).toBe('warm');
    expect(state.coverMetObjectId).toBe(101);
    expect(state.items[2]).toEqual({ artwork: metA, wallText: 'Centerpiece' });
    expect(state.items[5]).toEqual({ artwork: userA, wallText: '' });
  });

  it('normalizes PhotoStudio user artwork summaries', () => {
    expect(userA).toMatchObject({
      source: 'user',
      itemKey: 'user:u1',
      userArtworkId: 'u1',
      title: 'My Studio Painting',
      artist: 'dilara',
      imageUrl: '/api/user-artworks/u1/image',
      hasOriginal: true,
      styleMetObjectId: 101,
    });
    expect(artworkKey(metA)).toBe('met:101');
    expect(artworkKey(userA)).toBe('user:u1');
  });
});

describe('slot placement, movement, and removal', () => {
  it('places, moves, swaps without duplicates, and preserves wallText', () => {
    let items = {};
    items = placeArtwork(items, metA, 0);
    items[0] = { ...items[0], wallText: 'First note' };
    items = placeArtwork(items, metB, 3);
    items[3] = { ...items[3], wallText: 'Second note' };

    expect(placedItems(items).map((i) => i.slot)).toEqual([0, 3]);
    expect(slotOf(items, 'met:202')).toBe(3);

    // Placing an artwork already in the room swaps the two slots
    const swapped = placeArtwork(items, metA, 3);
    expect(swapped[3].artwork).toEqual(metA);
    expect(swapped[3].wallText).toBe('First note');
    expect(swapped[0].artwork).toEqual(metB);
    expect(swapped[0].wallText).toBe('Second note');

    // Moving to an empty slot deletes the old slot
    const moved = moveItem(swapped, 3, 7);
    expect(moved[3]).toBeUndefined();
    expect(moved[7].artwork).toEqual(metA);
    expect(moved[7].wallText).toBe('First note');

    // No-op when source equals destination or is empty
    expect(moveItem(moved, 7, 7)).toBe(moved);
    expect(moveItem(moved, 11, 2)).toBe(moved);

    // Removing a slot leaves other slots intact
    const removed = removeItem(moved, 7);
    expect(removed[7]).toBeUndefined();
    expect(removed[0].artwork).toEqual(metB);
  });

  it('updates and strips user artworks cleanly', () => {
    const items = {
      1: { artwork: userA, wallText: 'Note' },
      2: { artwork: metA, wallText: '' },
    };
    const updated = withUpdatedArtwork(items, {
      userArtworkId: 'u1',
      title: 'Renamed Painting',
      imageUrl: '/api/user-artworks/u1/image?v=2',
    });
    expect(updated[1].artwork.title).toBe('Renamed Painting');
    expect(updated[1].artwork.imageUrl).toBe('/api/user-artworks/u1/image?v=2');
    expect(updated[2].artwork).toEqual(metA);

    const payload = toPayload({
      ...emptyEditor(),
      title: '  My Room  ',
      description: '  Curator notes  ',
      coverMetObjectId: 101,
      items: updated,
    });
    expect(payload.title).toBe('My Room');
    expect(payload.description).toBe('Curator notes');
    expect(payload.coverMetObjectId).toBe(101);
    expect(payload.items).toEqual([
      { source: 'user', slot: 1, wallText: 'Note', userArtworkId: 'u1' },
      { source: 'met', slot: 2, wallText: '', metObjectId: 101 },
    ]);

    const stripped = withoutUserArtwork(payload, 'u1');
    expect(stripped.items).toHaveLength(1);
    expect(stripped.items[0].metObjectId).toBe(101);
  });

  it('drops coverMetObjectId from payload if the cover artwork is no longer in the room', () => {
    const payload = toPayload({
      ...emptyEditor(),
      title: 'Valid Title',
      coverMetObjectId: 999,
      items: { 0: { artwork: metA, wallText: '' } },
    });
    expect(payload.coverMetObjectId).toBeNull();
  });
});

describe('validation, error mapping, layout, and preview', () => {
  it('validates title, description, and per-slot wallText limits', () => {
    const bad = {
      ...emptyEditor(),
      title: 'ab',
      description: 'x'.repeat(LIMITS.descriptionMax + 1),
      items: {
        4: { artwork: metA, wallText: 'w'.repeat(LIMITS.wallTextMax + 1) },
      },
    };
    const errors = validateEditor(bad);
    expect(errors.title).toMatch(/at least 3/);
    expect(errors.description).toMatch(/at most 1000/);
    expect(errors['wallText.4']).toMatch(/at most 500/);

    const ok = {
      ...emptyEditor(),
      title: 'Valid Exhibition',
      description: 'Short description',
      items: { 4: { artwork: metA, wallText: 'Nice piece' } },
    };
    expect(validateEditor(ok)).toEqual({});
  });

  it('maps server item-index errors back to editor slot keys', () => {
    const payload = {
      items: [
        { slot: 2, metObjectId: 101 },
        { slot: 9, metObjectId: 202 },
      ],
    };
    const mapped = toEditorErrors(
      {
        title: 'Title is required',
        'items.1.wallText': 'Too long',
        'items.0.metObjectId': 'Unknown artwork',
      },
      payload
    );
    expect(mapped).toEqual({
      title: 'Title is required',
      'wallText.9': 'Too long',
      items: 'Unknown artwork',
    });
  });

  it('assigns all 12 room slots to the 4 walls and produces valid preview shape', () => {
    const totalWallSlots = Object.values(SLOTS_BY_WALL).reduce((sum, arr) => sum + arr.length, 0);
    expect(totalWallSlots).toBe(SLOTS.length);
    for (const slot of SLOTS) {
      expect(['north', 'east', 'south', 'west']).toContain(wallOf(slot));
      const offset = slotOffset(slot);
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThanOrEqual(1);
    }
    expect(placeLabel(0)).toBe('Place 1');
    expect(placeLabel(11)).toBe('Place 12');

    const preview = toPreviewExhibition(
      { ...emptyEditor(), title: '   ', items: { 0: { artwork: metA, wallText: ' hi ' } } },
      { username: 'curator' }
    );
    expect(preview.title).toBe('Untitled exhibition');
    expect(preview.owner).toEqual({ username: 'curator' });
    expect(preview.items[0]).toMatchObject({
      slot: 0,
      wallText: 'hi',
      reactions: { moving: 0, surprising: 0, thoughtful: 0 },
      myReaction: null,
    });
  });
});
