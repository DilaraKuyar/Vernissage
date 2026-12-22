import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import EditorialFlipbook, { buildSpreads } from '../components/editorial/EditorialFlipbook.jsx';
import {
  exportPublicationPdf,
  hexToCmykChannels,
  toWinAnsiSafe,
} from '../utils/editorialPdf.js';
import {
  fitCompleteSentences,
  paginatePagesForReading,
  splitIntoSentences,
  splitTextAtSentenceBoundary,
} from '../utils/editorialPagination.js';
import {
  EDITORIAL_TEMPLATES,
  autoComposePages,
  splitEditorialTitle,
} from '../utils/editorialTemplates.js';

const artworks = [
  {
    itemKey: 'met:1',
    title: 'Sunflowers',
    artist: 'Vincent van Gogh',
    date: '1888',
    medium: 'Oil on canvas',
    department: 'European Paintings',
    wallText: 'Radiant cadmium yellows.',
    imageUrl: '',
    imageUrlLarge: '',
  },
  {
    itemKey: 'met:2',
    title: 'The Great Wave',
    artist: 'Hokusai',
    date: '1831',
    medium: 'Polychrome woodblock print',
    department: 'Asian Art',
    wallText: '',
    imageUrl: '',
    imageUrlLarge: '',
  },
  {
    itemKey: 'met:3',
    title: 'Nocturne in Blue',
    artist: 'Whistler',
    date: '1875',
    medium: 'Oil on canvas',
    department: 'American Wing',
    wallText: '',
    imageUrl: '',
    imageUrlLarge: '',
  },
];

describe('Editorial templates & autoComposePages', () => {
  it('composes cover, contents, foreword, plates, voices, and colophon for all 4 templates', () => {
    for (const templateId of Object.keys(EDITORIAL_TEMPLATES)) {
      const pages = autoComposePages({
        title: 'Autumn Salon',
        subtitle: 'A Curated Monograph',
        issueNumber: 'Issue No. 01',
        publicationDate: 'December 2026',
        editorName: 'dilara',
        editorNote: 'Notes on light and form.',
        template: templateId,
        artworks,
        comments: [{ author: { username: 'miray' }, text: 'Wonderful atmosphere.' }],
      });

      expect(pages[0].type).toBe('cover');
      expect(pages.some((p) => p.type === 'toc')).toBe(true);
      expect(pages.some((p) => p.type === 'foreword')).toBe(true);
      expect(pages.some((p) => p.layout === 'monograph-spread')).toBe(true);
      expect(pages.some((p) => p.type === 'voices')).toBe(true);
      expect(pages[pages.length - 1].type).toBe('colophon');
    }

    const parsed = splitEditorialTitle(
      'Storm below Mount Fuji (Sanka no haku u), from the series Thirty-six Views of Mount Fuji (Fugaku sanjūrokkei)'
    );
    expect(parsed.displayTitle).toBe('Storm below Mount Fuji');
    expect(parsed.seriesLine).toBe('From the series Thirty-six Views of Mount Fuji');
    expect(
      splitEditorialTitle('Seaside Village in Winter, from Eight Views of Omi').displayTitle
    ).toBe('Seaside Village in Winter');

    // Diptych must use "Curated Pairing" when departments differ (Asian Art + American Wing) and zero filler
    const samplePages = autoComposePages({
      title: 'Autumn Salon',
      editorName: 'dilara',
      artworks,
    });
    const diptych = samplePages.find((p) => p.type === 'diptych');
    expect(diptych).toBeDefined();
    expect(diptych.heading).toBe('Curated Pairing');
    expect(diptych.body).toBe('');
  });
});

describe('EditorialFlipbook', () => {
  it('groups pages into double spreads and renders interactive page navigation', () => {
    const pages = autoComposePages({
      title: 'Autumn Salon',
      issueNumber: 'Issue No. 01',
      editorName: 'dilara',
      artworks,
    });
    const spreads = buildSpreads(pages);
    expect(spreads[0].left).toBeNull();
    expect(spreads[0].right.page.type).toBe('cover');
    expect(spreads[1].left.page.type).toBe('toc');

    render(
      <EditorialFlipbook
        publication={{
          title: 'Autumn Salon',
          issueNumber: 'Issue No. 01',
          palette: EDITORIAL_TEMPLATES['luxury-editorial'].palette,
          typography: EDITORIAL_TEMPLATES['luxury-editorial'].typography,
          printSpec: EDITORIAL_TEMPLATES['luxury-editorial'].printSpec,
          pages,
        }}
      />
    );

    expect(screen.getByText(/Page 1 \(Cover\)/i)).toBeInTheDocument();
    const soundBtn = screen.getByRole('button', { name: /Page sound: On/i });
    fireEvent.click(soundBtn);
    expect(screen.getByRole('button', { name: /Page sound: Off/i })).toBeInTheDocument();

    const nextBtn = screen.getByRole('button', { name: 'Next →' });
    expect(nextBtn).not.toBeDisabled();
    fireEvent.click(nextBtn);
  });
});

describe('Real PDF Export Engine (pdf-lib)', () => {
  it('converts hex to CMYK cleanly and sanitizes Turkish characters for WinAnsi', () => {
    const black = hexToCmykChannels('#000000');
    expect(black.k).toBe(1);
    const white = hexToCmykChannels('#ffffff');
    expect(white).toEqual({ c: 0, m: 0, y: 0, k: 0 });
    expect(toWinAnsiSafe('Şişli Çağdaş Müze — “Işık”')).toBe('Sisli Çagdas Müze - "Isik"');
  });

  it('produces real downloadable Digital and Print-Ready PDF binaries', async () => {
    const pages = autoComposePages({
      title: 'Istanbul Modern Monograph',
      subtitle: 'Light & Form',
      issueNumber: 'Issue No. 02',
      publicationDate: 'December 2026',
      editorName: 'dilara',
      artworks,
    });
    const pub = {
      title: 'Istanbul Modern Monograph',
      subtitle: 'Light & Form',
      issueNumber: 'Issue No. 02',
      editorName: 'dilara',
      palette: EDITORIAL_TEMPLATES['museum-catalogue'].palette,
      typography: EDITORIAL_TEMPLATES['museum-catalogue'].typography,
      printSpec: EDITORIAL_TEMPLATES['museum-catalogue'].printSpec,
      pages,
    };

    const digital = await exportPublicationPdf(pub, { mode: 'digital' });
    expect(digital.filename).toBe('istanbul-modern-monograph-digital.pdf');
    expect(digital.pageCount).toBe(pages.length);
    expect(digital.byteLength).toBeGreaterThan(500);

    const print = await exportPublicationPdf(pub, { mode: 'print' });
    expect(print.filename).toBe('istanbul-modern-monograph-print-ready.pdf');
    expect(print.pageCount).toBe(pages.length);
    expect(print.byteLength).toBeGreaterThan(digital.byteLength);
  });

  it('flows overflowing essays onto continuation PDF pages cleanly without cutting mid-sentence', async () => {
    const longBody = Array.from(
      { length: 65 },
      (_, idx) => `Sentence number ${idx + 1} explores light, shadow, and quiet brushwork across the archival gallery canvas.`
    ).join(' ');

    const pub = {
      title: 'Long Essay Monograph',
      issueNumber: 'Issue No. 03',
      editorName: 'dilara',
      palette: EDITORIAL_TEMPLATES['luxury-editorial'].palette,
      typography: EDITORIAL_TEMPLATES['luxury-editorial'].typography,
      printSpec: EDITORIAL_TEMPLATES['luxury-editorial'].printSpec,
      pages: [
        {
          id: 'p1',
          type: 'foreword',
          layout: 'editorial-columns',
          kicker: 'Opening Essay',
          heading: 'On Quiet Spaces',
          subheading: 'By dilara',
          body: longBody,
        },
      ],
    };

    const result = await exportPublicationPdf(pub, { mode: 'digital' });
    expect(result.pageCount).toBeGreaterThan(1);
  });
});

describe('Sentence-safe editorial pagination', () => {
  it('preserves abbreviations like ca., No., and initials without breaking sentences', () => {
    const sentences = splitIntoSentences(
      'Painted ca. 1830 by J. M. W. Turner in Issue No. 01. The light dissolves into mist.'
    );
    expect(sentences).toEqual([
      'Painted ca. 1830 by J. M. W. Turner in Issue No. 01.',
      'The light dissolves into mist.',
    ]);
  });

  it('never cuts a sentence in half when trimming or paginating long essays', () => {
    const trimmed = fitCompleteSentences(
      'First complete sentence. Second complete sentence that should be kept. Third sentence exceeds limit.',
      82
    );
    expect(trimmed).toBe('First complete sentence. Second complete sentence that should be kept.');

    const longEssay = Array.from(
      { length: 16 },
      (_, i) => `Archival sentence ${i + 1} traces the subtle pigment harmony and gallery light.`
    ).join(' ');

    const split = splitTextAtSentenceBoundary(longEssay, 350);
    expect(split.fitted.endsWith('.')).toBe(true);
    expect(split.remainder.startsWith('Archival sentence')).toBe(true);
    expect(`${split.fitted} ${split.remainder}`).toBe(longEssay);

    const paginated = paginatePagesForReading(
      [
        {
          id: 'plate-1',
          type: 'plate-editorial',
          layout: 'monograph-spread',
          kicker: 'Plate I',
          heading: 'Study in Gold',
          subheading: 'Artist · 1890',
          body: longEssay,
        },
      ],
      {
        typography: EDITORIAL_TEMPLATES['luxury-editorial'].typography,
        printSpec: EDITORIAL_TEMPLATES['luxury-editorial'].printSpec,
      }
    );

    expect(paginated.length).toBeGreaterThan(1);
    for (const p of paginated) {
      expect(p.body.trim().endsWith('.')).toBe(true);
    }
    const recombined = paginated.map((p) => p.body.trim()).join(' ');
    expect(recombined).toBe(longEssay);
  });
});
