import { describe, expect, it } from 'vitest';
import { generateGroundedEditorial } from '../services/editorialAssistant.js';
import {
  assistPublicationSchema,
  createPublicationSchema,
  updatePublicationSchema,
} from '../validators/publications.js';

const sampleExhibition = {
  title: 'Light on the Water',
  description: 'A quiet study of coastal horizons.',
  roomTheme: 'warm',
  owner: { username: 'dilara' },
};

const sampleArtworks = [
  {
    source: 'met',
    itemKey: 'met:101',
    title: 'Harbor at Dusk',
    artist: 'Claude Monet',
    date: '1874',
    medium: 'Oil on canvas',
    culture: 'French',
    department: 'European Paintings',
    wallText: 'Notice the warm reflections along the pier.',
  },
  {
    source: 'met',
    itemKey: 'met:102',
    title: 'Untitled Sketch',
    artist: '',
    date: '',
    medium: '',
    culture: '',
    department: '',
    wallText: '',
  },
];

describe('grounded editorial assistant', () => {
  it('writes a foreword grounded strictly in exhibition metadata and comments', () => {
    const res = generateGroundedEditorial({
      mode: 'foreword',
      tone: 'editorial',
      publication: { title: 'Light on the Water', editorName: 'dilara' },
      exhibition: sampleExhibition,
      artworks: sampleArtworks,
      comments: [{ author: { username: 'miray' }, text: 'Deeply calming room.' }],
    });

    expect(res.draft).toContain('Light on the Water');
    expect(res.draft).toContain('dilara');
    expect(res.draft).toContain('Claude Monet');
    expect(res.groundedFacts.length).toBeGreaterThan(3);
  });

  it('writes artwork essays without inventing missing dates or artists', () => {
    const rich = generateGroundedEditorial({
      mode: 'artwork_essay',
      tone: 'scholarly',
      artworks: sampleArtworks,
      itemKey: 'met:101',
    });
    expect(rich.draft).toContain('Harbor at Dusk');
    expect(rich.draft).toContain('1874');
    expect(rich.draft).toContain('Oil on canvas');
    expect(rich.draft).toContain('Notice the warm reflections');

    const sparse = generateGroundedEditorial({
      mode: 'artwork_essay',
      tone: 'scholarly',
      artworks: sampleArtworks,
      itemKey: 'met:102',
    });
    expect(sparse.draft).toContain('Untitled Sketch');
    expect(sparse.draft).toContain('unattributed maker');
    expect(sparse.draft).not.toContain('1874');
  });

  it('generates a curatorial review referencing visitor comments', () => {
    const review = generateGroundedEditorial({
      mode: 'curatorial_review',
      tone: 'editorial',
      publication: { title: 'Light on the Water', editorName: 'dilara' },
      exhibition: sampleExhibition,
      artworks: sampleArtworks,
      comments: [{ author: { username: 'miray' }, text: 'Deeply calming room.' }],
    });
    expect(review.draft).toContain('Deeply calming room.');
    expect(review.groundedFacts).toEqual(
      expect.arrayContaining(['Works with curator wall notes: 1/2'])
    );
  });
});

describe('publication validators', () => {
  it('validates create, update, and assist payloads', () => {
    expect(
      createPublicationSchema.safeParse({
        exhibitionId: '507f1f77bcf86cd799439011',
        template: 'museum-catalogue',
      }).success
    ).toBe(true);
    expect(
      createPublicationSchema.safeParse({ exhibitionId: 'bad-id' }).success
    ).toBe(false);
    expect(
      updatePublicationSchema.safeParse({
        title: 'Winter Monograph',
        printSpec: { pageSize: 'A4', bleedMm: 3, marginMm: 20, colorProfile: 'CMYK-FOGRA39' },
      }).success
    ).toBe(true);
    expect(updatePublicationSchema.safeParse({}).success).toBe(false);
    expect(
      assistPublicationSchema.safeParse({ mode: 'artwork_essay', tone: 'scholarly' }).success
    ).toBe(true);
  });
});
