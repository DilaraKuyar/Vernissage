// Tests for stripHtml and for Artwork documents saved with HTML in their titles (no database needed).
import { describe, expect, it } from 'vitest';
import { Artwork } from '../models/Artwork.js';
import { toArtworkSummary } from '../services/metService.js';
import { stripHtml } from '../utils/text.js';

describe('stripHtml', () => {
  it('removes tags and keeps their text', () => {
    expect(stripHtml('Armor (<i>Dō-maru</i>)')).toBe('Armor (Dō-maru)');
    expect(stripHtml('Plate<br/>with <span class="x">birds</span>')).toBe('Platewith birds');
  });

  it('decodes entities and collapses spaces', () => {
    expect(stripHtml('Tom &amp; Jerry &#8211; &#x2014;  &quot;Act&nbsp;I&quot; ')).toBe(
      'Tom & Jerry – — "Act I"'
    );
  });

  it('leaves a lone angle bracket and non-strings alone', () => {
    expect(stripHtml('1 < 2 > 0')).toBe('1 < 2 > 0');
    expect(stripHtml(undefined)).toBeUndefined();
  });
});

describe('Artwork saved before the cleanup', () => {
  const doc = new Artwork({
    metObjectId: 22505,
    title: 'Armor (<i>Dō-maru</i>)',
    artist: '<b>Myōchin</b> Muneyoshi',
    imageSmall: 'https://images.metmuseum.org/x.jpg',
    isPublicDomain: true,
  });

  it('reads plain text', () => {
    expect(doc.title).toBe('Armor (Dō-maru)');
    expect(doc.toJSON()).toMatchObject({ title: 'Armor (Dō-maru)', artist: 'Myōchin Muneyoshi' });
    expect(toArtworkSummary(doc)).toMatchObject({ title: 'Armor (Dō-maru)' });
  });
});
