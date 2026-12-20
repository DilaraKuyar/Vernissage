// Unit tests for curatorial movement presets, date parsing, and 4-wall auto-layout strategies.
import { describe, expect, it } from 'vitest';
import {
  MOVEMENTS,
  parseArtworkYear,
  selectBalancedSlots,
  suggestRoomLayout,
} from '../utils/curatorialLayout.js';
import { placedItems } from '../utils/editorState.js';

const sampleItems = {
  0: {
    artwork: {
      source: 'met',
      metObjectId: 1,
      title: 'Starry Study',
      artist: 'Van Gogh',
      date: '1889',
      department: 'European Paintings',
      culture: 'Dutch',
    },
    wallText: 'Late night sky',
  },
  1: {
    artwork: {
      source: 'met',
      metObjectId: 2,
      title: 'Renaissance Portrait',
      artist: 'Raphael',
      date: 'ca. 1510',
      department: 'European Paintings',
      culture: 'Italian',
    },
    wallText: 'Florentine light',
  },
  2: {
    artwork: {
      source: 'met',
      metObjectId: 3,
      title: 'Marble Bust',
      artist: '',
      date: '2nd century BCE',
      department: 'Greek and Roman Art',
      culture: 'Greek',
    },
    wallText: 'Classical marble',
  },
  3: {
    artwork: {
      source: 'user',
      userArtworkId: 'p1',
      title: 'My Painted Harbor',
      artist: 'dilara',
      date: '',
    },
    wallText: 'Personal piece',
  },
};

describe('parseArtworkYear', () => {
  it('parses years, circa dates, centuries, and BCE dates', () => {
    expect(parseArtworkYear('1889')).toBe(1889);
    expect(parseArtworkYear('ca. 1665')).toBe(1665);
    expect(parseArtworkYear('16th century')).toBe(1550);
    expect(parseArtworkYear('5th century BCE')).toBe(-450);
    expect(parseArtworkYear('ca. 200 B.C.')).toBe(-200);
    expect(parseArtworkYear('')).toBeNull();
  });
});

describe('suggestRoomLayout', () => {
  it('spreads artworks across all four walls and preserves every wallText', () => {
    const slots4 = selectBalancedSlots(4);
    expect(slots4).toEqual([7, 1, 4, 10]); // South, North, East, West

    const { items } = suggestRoomLayout(sampleItems, 'focal', { coverMetObjectId: 2 });
    // Cover artwork (id 2) sits at slot 7 (South entrance focal wall) with its wallText intact
    expect(items[7].artwork.metObjectId).toBe(2);
    expect(items[7].wallText).toBe('Florentine light');
    expect(placedItems(items)).toHaveLength(4);
  });

  it('orders artworks chronologically clockwise from BCE to 19th century, undated last', () => {
    const { items, summary } = suggestRoomLayout(sampleItems, 'chronological');
    const ordered = placedItems(items).map((i) => i.artwork.title);
    expect(ordered).toEqual([
      'Marble Bust',
      'Renaissance Portrait',
      'Starry Study',
      'My Painted Harbor',
    ]);
    expect(summary).toContain('150 BCE');
    expect(summary).toContain('1889');
  });

  it('orders artworks smoothly by measured hue/luminance in color harmony mode', () => {
    const { items } = suggestRoomLayout(sampleItems, 'color', {
      colorsByKey: {
        'met:1': { hue: 220, sat: 0.7, lum: 0.4 }, // cool blue
        'met:2': { hue: 30, sat: 0.6, lum: 0.5 }, // warm ochre
        'met:3': { hue: 0, sat: 0.05, lum: 0.85 }, // pale neutral marble
        'user:p1': { hue: 140, sat: 0.5, lum: 0.5 }, // green
      },
    });
    const ordered = placedItems(items).map((i) => i.artwork.title);
    expect(ordered).toEqual([
      'Marble Bust',
      'Renaissance Portrait',
      'My Painted Harbor',
      'Starry Study',
    ]);
  });

  it('groups artworks by department and keeps PhotoStudio works together', () => {
    const { items } = suggestRoomLayout(sampleItems, 'grouped');
    const ordered = placedItems(items).map((i) => i.artwork.title);
    // European Paintings together, then Greek & Roman, then studio work
    expect(ordered[0]).toBe('Starry Study');
    expect(ordered[1]).toBe('Renaissance Portrait');
    expect(ordered[3]).toBe('My Painted Harbor');
  });

  it('defines valid movement presets with room themes and strategies', () => {
    expect(MOVEMENTS.length).toBeGreaterThanOrEqual(5);
    for (const m of MOVEMENTS) {
      expect(['white', 'dark', 'warm']).toContain(m.roomTheme);
      expect(m.query.length).toBeGreaterThan(2);
    }
  });
});
