import { describe, expect, it } from 'vitest';
import {
  extractWikidataId,
  trimToEditorialSentences,
} from '../services/artContextService.js';
import {
  generateGroundedEditorial,
  splitEditorialTitle,
} from '../services/editorialAssistant.js';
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
    title:
      'Storm below Mount Fuji (Sanka no haku u), from the series Thirty-six Views of Mount Fuji (Fugaku sanjūrokkei)',
    artist: 'Katsushika Hokusai',
    artistBio: 'Japanese, Tokyo (Edo) 1760–1849 Tokyo (Edo)',
    date: 'ca. 1830–32',
    period: 'Edo period (1615–1868)',
    medium: 'Woodblock print; ink and color on paper',
    culture: 'Japan',
    department: 'Asian Art',
    tags: ['Mountains', 'Lightning', 'Storms'],
    workSummary:
      'Rainstorm Beneath the Summit is a woodblock print by Japanese ukiyo-e artist Hokusai, part of his celebrated Fuji series.',
    artistSummary:
      'Katsushika Hokusai was a Japanese ukiyo-e painter and printmaker of the Edo period.',
    wallText: 'Notice the sharp lightning bolt cutting across the dark base of the mountain.',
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

describe('smart editorial title parser & Wikipedia helpers', () => {
  it('splits verbose Met titles into crisp display title + clean series subtitle', () => {
    const parsed = splitEditorialTitle(sampleArtworks[0].title);
    expect(parsed.displayTitle).toBe('Storm below Mount Fuji');
    expect(parsed.seriesLine).toBe('From the series Thirty-six Views of Mount Fuji');
  });

  it('extracts Wikidata Q-IDs and trims Wikipedia extracts cleanly', () => {
    expect(extractWikidataId('https://www.wikidata.org/wiki/Q5586')).toBe('Q5586');
    expect(extractWikidataId('')).toBeNull();
    expect(
      trimToEditorialSentences('First sentence. Second sentence. Third sentence. Fourth sentence.', 2)
    ).toBe('First sentence. Second sentence.');
  });
});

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
    expect(res.draft).toContain('Katsushika Hokusai');
    expect(res.groundedFacts.length).toBeGreaterThan(3);
  });

  it('writes rich art-historical essays without robotically repeating the verbose title', () => {
    const rich = generateGroundedEditorial({
      mode: 'artwork_essay',
      tone: 'editorial',
      artworks: sampleArtworks,
      itemKey: 'met:101',
    });
    expect(rich.heading).toBe('Storm below Mount Fuji');
    expect(rich.draft).toContain('Rainstorm Beneath the Summit');
    expect(rich.draft).toContain('Edo period');
    expect(rich.draft).toContain('lightning');
    expect(rich.draft).not.toContain('is executed in Woodblock print');
    expect(rich.draft).not.toContain('Fugaku sanjūrokkei');

    const sparse = generateGroundedEditorial({
      mode: 'artwork_essay',
      tone: 'scholarly',
      artworks: sampleArtworks,
      itemKey: 'met:102',
    });
    expect(sparse.heading).toBe('Untitled Sketch');
    expect(sparse.draft).toContain('unattributed maker');
    expect(sparse.draft).not.toContain('1830');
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
  it('validates create, update, and assist payloads including monograph-spread layout', () => {
    expect(
      createPublicationSchema.safeParse({
        exhibitionId: '507f1f77bcf86cd799439011',
        template: 'museum-catalogue',
      }).success
    ).toBe(true);
    expect(
      updatePublicationSchema.safeParse({
        title: 'Winter Monograph',
        pages: [{ id: 'p1', type: 'plate-editorial', layout: 'monograph-spread', heading: 'Study' }],
        printSpec: { pageSize: 'A4', bleedMm: 3, marginMm: 20, colorProfile: 'CMYK-FOGRA39' },
      }).success
    ).toBe(true);
    expect(updatePublicationSchema.safeParse({}).success).toBe(false);
    expect(
      assistPublicationSchema.safeParse({ mode: 'artwork_essay', tone: 'scholarly' }).success
    ).toBe(true);
  });
});
