import { describe, expect, it } from 'vitest';
import {
  cleanArtistName,
  cleanEditorialTitle,
  extractWikidataId,
  trimToEditorialSentences,
} from '../services/artContextService.js';
import {
  createUsageTracker,
  generateGroundedEditorial,
  sharedDiptychHeading,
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
    date: 'ca. 1830–32',
    period: 'Edo period (1615–1868)',
    medium: 'Woodblock print; ink and color on paper',
    culture: 'Japan',
    department: 'Asian Art',
    summary:
      'Rainstorm Beneath the Summit is a woodblock print by Japanese ukiyo-e artist Hokusai. It forms part of his celebrated views of Mount Fuji.',
    wallText: 'Notice the sharp lightning bolt cutting across the dark base of the mountain.',
  },
  {
    source: 'met',
    itemKey: 'met:102',
    title: 'Untitled Sketch (Study)',
    artist: 'Unknown Maker',
    date: '1700s',
    medium: 'Ink on paper',
    culture: '',
    department: 'Drawings and Prints',
    summary: '',
    wallText: '',
  },
];

describe('smart editorial title parser & Wikidata/Wikipedia helpers', () => {
  it('strips (...) parentheticals and any ", from ..." suffixes cleanly', () => {
    const parsed = splitEditorialTitle(sampleArtworks[0].title);
    expect(parsed.displayTitle).toBe('Storm below Mount Fuji');
    expect(cleanEditorialTitle(sampleArtworks[0].title)).toBe('Storm below Mount Fuji');
    expect(
      cleanEditorialTitle('Seaside Village in Winter, from Eight Views of Xiao and Xiang')
    ).toBe('Seaside Village in Winter');
    expect(
      splitEditorialTitle('Seaside Village in Winter (Koshū), from Eight Views').displayTitle
    ).toBe('Seaside Village in Winter');
    expect(cleanEditorialTitle('Untitled Sketch (Study)')).toBe('Untitled Sketch');
  });

  it('extracts Wikidata Q-IDs, cleans artist names, and trims summaries to 2 complete sentences (~250 chars)', () => {
    expect(extractWikidataId('https://www.wikidata.org/wiki/Q5586')).toBe('Q5586');
    expect(extractWikidataId('')).toBeNull();
    expect(cleanArtistName('Attributed to Francesco Guardi (Italian, 1712–1793)')).toBe(
      'Francesco Guardi'
    );
    expect(
      trimToEditorialSentences(
        'First sentence ends cleanly. Second sentence also fits well. Third sentence should be excluded.',
        2,
        250
      )
    ).toBe('First sentence ends cleanly. Second sentence also fits well.');

    // Never cuts mid-sentence even when the second sentence exceeds ~250 chars
    const trimmed = trimToEditorialSentences(
      'Short opening sentence about the painting. This second sentence is intentionally written to be much longer so that combining both sentences together would push the total well past the two hundred and fifty character editorial limit set for a clean magazine plate.',
      2,
      250
    );
    expect(trimmed).toBe('Short opening sentence about the painting.');
    expect(trimmed.endsWith('.')).toBe(true);
  });
});

describe('grounded editorial assistant (Wikidata + Wikipedia, zero filler)', () => {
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

  it('uses only real Wikipedia summary + wall note and leaves sparse plates clean without forced filler', () => {
    const rich = generateGroundedEditorial({
      mode: 'artwork_essay',
      artworks: sampleArtworks,
      itemKey: 'met:101',
    });
    expect(rich.heading).toBe('Storm below Mount Fuji');
    expect(rich.draft).toContain('Rainstorm Beneath the Summit');
    expect(rich.draft).toContain('lightning');
    expect(rich.draft).not.toContain('Fugaku sanjūrokkei');

    const sparse = generateGroundedEditorial({
      mode: 'artwork_essay',
      artworks: sampleArtworks,
      itemKey: 'met:102',
    });
    expect(sparse.heading).toBe('Untitled Sketch');
    expect(sparse.draft).toBe('');
  });

  it('gives diptychs a short shared section heading (never Title1 / Title2) and deduplicates Wikipedia summaries', () => {
    const tracker = createUsageTracker();
    const pair = [
      {
        source: 'met',
        itemKey: 'met:201',
        title: 'An Extensive Wooded Landscape',
        artist: 'Philips Koninck',
        date: '1670s',
        medium: 'Oil on canvas',
        department: 'European Paintings',
        summary: 'Philips Koninck was a Dutch landscape painter known for sweeping river panoramas.',
      },
      {
        source: 'met',
        itemKey: 'met:202',
        title: 'Fantastic Landscape',
        artist: 'Francesco Guardi',
        date: 'ca. 1765',
        medium: 'Oil on canvas',
        department: 'European Paintings',
        summary: 'Francesco Guardi was an Italian painter of the classic Venetian school.',
      },
    ];

    expect(sharedDiptychHeading(pair[0], pair[1])).toBe('European Paintings');
    expect(
      sharedDiptychHeading(pair[1], { ...pair[0], department: 'Asian Art' })
    ).toBe('Curated Pairing');

    const diptych = generateGroundedEditorial({
      mode: 'diptych_essay',
      artworks: pair,
      itemKey: 'met:201',
      secondaryItemKey: 'met:202',
      usedTracker: tracker,
    });

    expect(diptych.heading).toBe('European Paintings');
    expect(diptych.heading).not.toContain('/');
    expect(diptych.draft).toContain('Philips Koninck');
    expect(diptych.draft).toContain('Francesco Guardi');

    // Second plate with the exact same summary must not repeat it
    const duplicate = generateGroundedEditorial({
      mode: 'artwork_essay',
      artworks: [{ ...pair[1], itemKey: 'met:203', title: 'Venetian Lagoon' }],
      itemKey: 'met:203',
      usedTracker: tracker,
    });
    expect(duplicate.draft).toBe('');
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
