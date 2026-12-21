// Professional Editorial Templates, Print Dimensions, Typography System, and Auto-Layout Engine
// inspired by Vogue, Kinfolk, and MoMA / Met Museum exhibition catalogues.
import { fitCompleteSentences, paginatePagesForReading } from './editorialPagination.js';

export const EDITORIAL_TEMPLATES = {
  'luxury-editorial': {
    id: 'luxury-editorial',
    name: 'Luxury Editorial',
    reference: 'Vogue · Harper’s Bazaar Art Issue',
    previewImage: '/editorial-previews/luxury-editorial.jpg',
    description:
      'Dramatic full-bleed plates, high-contrast Bodoni headlines, double gallery-blue frames, and crisp modern alabaster margins.',
    typography: { headingFont: 'didot', bodyFont: 'inter', scale: 'generous' },
    palette: { paper: '#f7f9fc', ink: '#0f172a', accent: '#25538a', muted: '#52647a' },
    printSpec: {
      pageSize: 'ArtBook',
      bleedMm: 3,
      marginMm: 18,
      colorProfile: 'CMYK-FOGRA39',
      cropMarks: true,
      highResImages: true,
    },
  },
  'museum-catalogue': {
    id: 'museum-catalogue',
    name: 'Museum Catalogue',
    reference: 'The Met · MoMA Exhibition Monograph',
    previewImage: '/editorial-previews/museum-catalogue.jpg',
    description:
      'Archival rag paper, Cormorant & Garamond scholarship, monospace catalogue indices, structured specimen labels, and slate-blue rules.',
    typography: { headingFont: 'cormorant', bodyFont: 'garamond', scale: 'classic' },
    palette: { paper: '#f1ece0', ink: '#1b2026', accent: '#3d5467', muted: '#59616a' },
    printSpec: {
      pageSize: 'A4',
      bleedMm: 3,
      marginMm: 22,
      colorProfile: 'CMYK-FOGRA39',
      cropMarks: true,
      highResImages: true,
    },
  },
  'contemporary-journal': {
    id: 'contemporary-journal',
    name: 'Contemporary Journal',
    reference: 'Kinfolk · Cereal Magazine',
    previewImage: '/editorial-previews/contemporary-journal.jpg',
    description:
      'Warm oat-linen paper, expansive Scandinavian whitespace, quiet Lora typography, unframed floating plates, and sage-olive accents.',
    typography: { headingFont: 'playfair', bodyFont: 'inter', scale: 'classic' },
    palette: { paper: '#f3efe7', ink: '#2d2823', accent: '#687357', muted: '#7d766d' },
    printSpec: {
      pageSize: 'Letter',
      bleedMm: 3,
      marginMm: 24,
      colorProfile: 'CMYK-SWOP',
      cropMarks: true,
      highResImages: true,
    },
  },
  'avant-garde': {
    id: 'avant-garde',
    name: 'Avant-Garde',
    reference: 'Independent Art Press · Experimental Zine',
    previewImage: '/editorial-previews/avant-garde.jpg',
    description:
      'Bold Swiss poster grids, stark obsidian and chalk contrast, oversized brutalist Syne display type, and electric vermilion blocks.',
    typography: { headingFont: 'inter', bodyFont: 'inter', scale: 'generous' },
    palette: { paper: '#f6f4ef', ink: '#101010', accent: '#c8432b', muted: '#524e4a' },
    printSpec: {
      pageSize: 'Square',
      bleedMm: 5,
      marginMm: 14,
      colorProfile: 'CMYK-FOGRA39',
      cropMarks: true,
      highResImages: true,
    },
  },
};

export const TEMPLATE_LIST = Object.values(EDITORIAL_TEMPLATES);

export const PRINT_PAGE_DIMENSIONS_MM = {
  A4: { label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  Letter: { label: 'US Letter (216 × 279 mm)', widthMm: 215.9, heightMm: 279.4 },
  ArtBook: { label: 'Art Monograph (210 × 280 mm)', widthMm: 210, heightMm: 280 },
  Square: { label: 'Square Folio (210 × 210 mm)', widthMm: 210, heightMm: 210 },
};

export const HEADING_FONTS = {
  didot: { label: 'Bodoni Moda (High Fashion)', css: '"Bodoni Moda", "Bodoni MT", Didot, serif' },
  cormorant: { label: 'Cormorant Garamond (Archival)', css: '"Cormorant Garamond", Georgia, serif' },
  playfair: { label: 'Lora / Playfair (Editorial)', css: '"Lora", "Playfair Display", Georgia, serif' },
  inter: { label: 'Syne / Space Grotesk (Avant-Garde)', css: '"Syne", "Space Grotesk", Inter, sans-serif' },
};

export const BODY_FONTS = {
  inter: { label: 'DM Sans / Inter', css: '"DM Sans", Inter, system-ui, sans-serif' },
  georgia: { label: 'Space Grotesk / Clean', css: '"Space Grotesk", Inter, system-ui, sans-serif' },
  garamond: { label: 'EB Garamond (Book)', css: '"EB Garamond", Garamond, Georgia, serif' },
};

export const PAGE_LAYOUT_OPTIONS = [
  { id: 'monograph-spread', label: 'Monograph Spread (3-Col)' },
  { id: 'asymmetric-left', label: 'Asymmetric Left' },
  { id: 'asymmetric-right', label: 'Asymmetric Right' },
  { id: 'full-bleed', label: 'Full-Bleed Plate' },
  { id: 'centered-plate', label: 'Centered Monograph' },
  { id: 'split-50', label: 'Split Diptych' },
  { id: 'editorial-columns', label: 'Editorial Columns' },
  { id: 'avant-collage', label: 'Avant-Garde Offset' },
];

export function splitEditorialTitle(rawTitle = '') {
  const clean = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!clean) return { displayTitle: 'Untitled', seriesLine: '' };

  let main = clean;
  let seriesLine = '';

  const fromMatch = /,\s*(from\s+.*)$/i.exec(main);
  if (fromMatch) {
    main = main.slice(0, fromMatch.index).trim();
    seriesLine = fromMatch[1]
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (seriesLine) {
      seriesLine = seriesLine.charAt(0).toUpperCase() + seriesLine.slice(1);
    }
  }

  const stripped = main
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[,;:\s]+$/, '')
    .trim();
  const displayTitle = stripped.length >= 2 ? stripped : main;
  return { displayTitle, seriesLine };
}

export function sharedDiptychHeading(primary, secondary) {
  const d1 = (primary?.department || '').trim();
  const d2 = (secondary?.department || '').trim();
  if (d1 && d2 && d1.toLowerCase() === d2.toLowerCase()) return d1;
  return 'Curated Pairing';
}

export const PAGE_TYPE_LABELS = {
  cover: 'Cover',
  toc: 'Contents',
  foreword: 'Foreword',
  'plate-full': 'Full Plate',
  'plate-editorial': 'Editorial Plate',
  diptych: 'Diptych',
  quote: 'Pull Quote',
  voices: 'Visitor Voices',
  colophon: 'Colophon',
};

export function pageAspectRatio(pageSize = 'ArtBook') {
  const dim = PRINT_PAGE_DIMENSIONS_MM[pageSize] || PRINT_PAGE_DIMENSIONS_MM.ArtBook;
  return dim.widthMm / dim.heightMm;
}

function romanNumeral(num) {
  const pairs = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = num;
  let out = '';
  for (const [v, s] of pairs) {
    while (n >= v) {
      out += s;
      n -= v;
    }
  }
  return out || String(num);
}

function artworkMeta(a) {
  const { displayTitle } = splitEditorialTitle(a.title);
  return {
    itemKey: a.itemKey || '',
    title: displayTitle,
    artist: a.artist || '',
    date: a.date || '',
    medium: a.medium || '',
    culture: a.culture || '',
    department: a.department || '',
    wallText: a.wallText || '',
  };
}

// Re-composes a full publication sequence dynamically from the currently included/ordered artworks.
export function autoComposePages({
  title,
  subtitle,
  issueNumber,
  publicationDate,
  editorName,
  editorNote,
  coverItemKey,
  template = 'luxury-editorial',
  artworks = [],
  comments = [],
}) {
  const pages = [];
  const coverWork =
    artworks.find((a) => a.itemKey === coverItemKey) || artworks[0] || null;
  const isAvant = template === 'avant-garde';
  const isCatalogue = template === 'museum-catalogue';

  pages.push({
    id: 'page-cover',
    type: 'cover',
    layout: isAvant ? 'avant-collage' : 'full-bleed',
    kicker: [issueNumber, publicationDate].filter(Boolean).join(' · '),
    heading: title || 'Untitled Edition',
    subheading: subtitle || `Curated by ${editorName || 'Curator'}`,
    body: '',
    quote: '',
    quoteAuthor: editorName || '',
    imageUrl: coverWork?.imageUrl || '',
    imageUrlLarge: coverWork?.imageUrlLarge || '',
    artworkMeta: coverWork ? artworkMeta(coverWork) : null,
    styleOverrides: {},
  });

  const tocLines = [
    '01 · Editor’s Foreword',
    ...artworks.map((a, idx) => {
      const { displayTitle } = splitEditorialTitle(a.title);
      return `${String(idx + 2).padStart(2, '0')} · Plate ${romanNumeral(idx + 1)} — ${displayTitle}`;
    }),
    ...(comments.length > 0
      ? [`${String(artworks.length + 2).padStart(2, '0')} · Visitor Voices`]
      : []),
  ];

  pages.push({
    id: 'page-toc',
    type: 'toc',
    layout: 'editorial-columns',
    kicker: 'Contents',
    heading: 'In This Edition',
    subheading: `${artworks.length} Selected ${artworks.length === 1 ? 'Plate' : 'Plates'}`,
    body: tocLines.join('\n'),
    quote: '',
    quoteAuthor: '',
    imageUrl: artworks[1]?.imageUrl || coverWork?.imageUrl || '',
    imageUrlLarge: artworks[1]?.imageUrlLarge || coverWork?.imageUrlLarge || '',
    styleOverrides: {},
  });

  const uniqueArtists = [...new Set(artworks.map((a) => (a.artist || '').trim()).filter(Boolean))];
  const uniqueDepts = [...new Set(artworks.map((a) => (a.department || '').trim()).filter(Boolean))];
  const forewordParts = [];
  if (editorNote?.trim()) {
    forewordParts.push(editorNote.trim());
  } else {
    forewordParts.push(
      `“${title || 'This exhibition'}” gathers ${artworks.length} selected ${artworks.length === 1 ? 'work' : 'works'} into a dedicated print and digital monograph.`
    );
  }
  if (uniqueArtists.length > 0 && forewordParts.join(' ').length < 240) {
    const shown = uniqueArtists.slice(0, 4);
    const listStr =
      shown.length === 1
        ? shown[0]
        : shown.length === 2
          ? `${shown[0]} and ${shown[1]}`
          : `${shown.slice(0, -1).join(', ')}, and ${shown[shown.length - 1]}`;
    forewordParts.push(
      `Across the gallery sequence, works by ${listStr}${uniqueArtists.length > 4 ? ` and ${uniqueArtists.length - 4} additional makers` : ''} enter into quiet visual dialogue.`
    );
  }
  if (uniqueDepts.length > 0 && forewordParts.join(' ').length < 340) {
    forewordParts.push(
      `Drawn from ${uniqueDepts.slice(0, 3).join(', ')}, each plate is accompanied by historical context and archival provenance.`
    );
  }

  pages.push({
    id: 'page-foreword',
    type: 'foreword',
    layout: 'editorial-columns',
    kicker: isCatalogue ? 'Catalogue Essay' : 'Opening Essay',
    heading: isCatalogue ? 'Curatorial Introduction' : 'Editor’s Foreword',
    subheading: editorName ? `By ${editorName}` : '',
    body: forewordParts.join('\n\n'),
    quote: editorNote?.trim() ? fitCompleteSentences(editorNote.trim(), 160, { maxSentences: 1 }) : '',
    quoteAuthor: editorName || '',
    styleOverrides: {},
  });

  const usedSummaries = new Set();

  function markUsed(text) {
    const key = String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .slice(0, 120);
    if (key) usedSummaries.add(key);
  }

  function isAlreadyUsed(text) {
    const key = String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .slice(0, 120);
    return !key || usedSummaries.has(key);
  }

  function takeUniqueSummary(work) {
    const raw = (work.summary || work.workSummary || work.artistSummary || '').trim();
    if (!raw) return '';
    const trimmed = fitCompleteSentences(raw, 250, { maxSentences: 2 });
    if (isAlreadyUsed(trimmed)) return '';
    markUsed(trimmed);
    return trimmed;
  }

  function takeRichEssay(work) {
    const paragraphs = [];
    const extRaw = (work.extendedSummary || work.summary || work.workSummary || '').trim();
    if (extRaw) {
      const extTrimmed = fitCompleteSentences(extRaw, 620, { maxSentences: 6 });
      if (extTrimmed && !isAlreadyUsed(extTrimmed)) {
        markUsed(extTrimmed);
        paragraphs.push(extTrimmed);
      }
    }
    const artistRaw = (work.artistSummary || '').trim();
    if (
      artistRaw &&
      paragraphs.join(' ').length < 360 &&
      !isAlreadyUsed(artistRaw) &&
      !paragraphs.some((p) => p.toLowerCase().includes(artistRaw.toLowerCase().slice(0, 48)))
    ) {
      const artistTrimmed = fitCompleteSentences(artistRaw, 260, { maxSentences: 2 });
      if (artistTrimmed) {
        markUsed(artistTrimmed);
        paragraphs.push(artistTrimmed);
      }
    }
    if (work.wallText?.trim()) {
      paragraphs.push(work.wallText.trim());
    }
    return paragraphs.join('\n\n');
  }

  let i = 0;
  let plateNum = 1;
  while (i < artworks.length) {
    const work = artworks[i];
    const next = artworks[i + 1];
    const canPair = next && i > 0 && i % 3 === 1 && !work.wallText && !next.wallText;

    if (canPair) {
      const diptychParas = [takeUniqueSummary(work), takeUniqueSummary(next)].filter(Boolean);

      pages.push({
        id: `page-diptych-${plateNum}`,
        type: 'diptych',
        layout: 'split-50',
        kicker: `Plates ${romanNumeral(plateNum)} & ${romanNumeral(plateNum + 1)}`,
        heading: sharedDiptychHeading(work, next),
        subheading: '',
        body: diptychParas.join('\n\n'),
        imageUrl: work.imageUrl || '',
        imageUrlLarge: work.imageUrlLarge || '',
        secondaryImageUrl: next.imageUrl || '',
        secondaryImageUrlLarge: next.imageUrlLarge || '',
        artworkMeta: artworkMeta(work),
        secondaryArtworkMeta: artworkMeta(next),
        styleOverrides: {},
      });
      i += 2;
      plateNum += 2;
      continue;
    }

    const { displayTitle } = splitEditorialTitle(work.title);
    const kickerLabel = isCatalogue
      ? `Cat. ${String(plateNum).padStart(2, '0')}`
      : `Plate ${romanNumeral(plateNum)}`;
    const subheadingText = [work.artist, work.date].filter(Boolean).join(' · ');

    const isMonograph = plateNum === 1;
    const isLeftSpreadSlot = pages.length % 2 === 1;
    const candidateExtendedLen =
      (work.extendedSummary || work.summary || '').trim().length +
      (work.wallText || '').trim().length;

    // Facing Feature Spread: One full page filled purely with the artwork plate, paired with
    // a richly populated facing Wikipedia + curator essay page — ONLY when there is substantial
    // prose (>= 240 chars) so a text-only page NEVER looks sparse or empty!
    const useFacingPlateEssaySpread =
      !isMonograph &&
      candidateExtendedLen >= 240 &&
      ((template === 'luxury-editorial' && isLeftSpreadSlot) || candidateExtendedLen > 300);

    if (useFacingPlateEssaySpread) {
      const richBody = takeRichEssay(work);
      if (richBody.length >= 220) {
        pages.push({
          id: `page-plate-${plateNum}`,
          type: 'plate-full',
          layout: 'full-bleed',
          kicker: kickerLabel,
          heading: displayTitle,
          subheading: subheadingText,
          body: '',
          quote: '',
          quoteAuthor: editorName || '',
          imageUrl: work.imageUrl || '',
          imageUrlLarge: work.imageUrlLarge || '',
          artworkMeta: artworkMeta(work),
          styleOverrides: {},
        });
        pages.push({
          id: `page-plate-${plateNum}-essay`,
          type: 'foreword',
          layout: 'asymmetric-left',
          kicker: `${kickerLabel} · Essay`,
          heading: displayTitle,
          subheading: [work.artist, work.date, work.medium].filter(Boolean).join(' · '),
          body: richBody,
          quote: work.wallText?.trim() || '',
          quoteAuthor: editorName || '',
          imageUrl: '',
          imageUrlLarge: '',
          artworkMeta: artworkMeta(work),
          styleOverrides: {},
          isContinuation: true,
        });
        i += 1;
        plateNum += 1;
        continue;
      }
    }

    const bodyLines = [];
    const wikiText = takeUniqueSummary(work);
    if (wikiText) bodyLines.push(wikiText);
    if (work.wallText?.trim()) bodyLines.push(work.wallText.trim());
    const bodyText = bodyLines.join('\n\n');

    const isFull = !isMonograph && plateNum % 3 === 0 && !work.wallText && !bodyText;
    pages.push({
      id: `page-plate-${plateNum}`,
      type: isFull ? 'plate-full' : 'plate-editorial',
      layout: isMonograph
        ? 'monograph-spread'
        : isFull
          ? 'full-bleed'
          : isAvant && plateNum % 2 === 0
            ? 'avant-collage'
            : plateNum % 2 === 1
              ? 'asymmetric-left'
              : 'asymmetric-right',
      kicker: kickerLabel,
      heading: displayTitle,
      subheading: subheadingText,
      body: bodyText,
      quote: work.wallText?.trim() || '',
      quoteAuthor: editorName || '',
      imageUrl: work.imageUrl || '',
      imageUrlLarge: work.imageUrlLarge || '',
      artworkMeta: artworkMeta(work),
      styleOverrides: {},
    });
    i += 1;
    plateNum += 1;
  }

  if (comments.length > 0) {
    pages.push({
      id: 'page-voices',
      type: 'voices',
      layout: 'editorial-columns',
      kicker: 'Exhibition Guestbook',
      heading: 'Visitor Voices',
      subheading: `${comments.length} Recorded Reflections`,
      body: comments
        .slice(0, 6)
        .map((c) => `“${c.text.trim()}” — ${c.author?.username || 'Visitor'}`)
        .join('\n\n'),
      quote: comments[0].text.trim(),
      quoteAuthor: comments[0].author?.username || 'Visitor',
      styleOverrides: {},
    });
  }

  pages.push({
    id: 'page-colophon',
    type: 'colophon',
    layout: 'centered-plate',
    kicker: 'Colophon',
    heading: title || 'Untitled Edition',
    subheading: [issueNumber, publicationDate].filter(Boolean).join(' · '),
    body: `Edited and curated by ${editorName || 'Curator'} in Vernissage Editorial Publishing Studio.\n\nMuseum plates courtesy of The Metropolitan Museum of Art Open Access Collection.`,
    quote: '',
    quoteAuthor: '',
    styleOverrides: {},
  });

  const preset = EDITORIAL_TEMPLATES[template] || EDITORIAL_TEMPLATES['luxury-editorial'];
  return paginatePagesForReading(pages, {
    typography: preset.typography,
    printSpec: preset.printSpec,
  });
}

export function createBlankPage(type = 'quote') {
  const id = `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (type === 'quote') {
    return {
      id,
      type: 'quote',
      layout: 'centered-plate',
      kicker: 'Interlude',
      heading: '',
      subheading: '',
      body: '',
      quote: 'Art enables us to find ourselves and lose ourselves at the same time.',
      quoteAuthor: 'Curatorial Note',
      imageUrl: '',
      imageUrlLarge: '',
      styleOverrides: {},
    };
  }
  return {
    id,
    type,
    layout: type === 'plate-full' ? 'full-bleed' : 'asymmetric-left',
    kicker: 'Editorial Spread',
    heading: 'New Page',
    subheading: '',
    body: '',
    quote: '',
    quoteAuthor: '',
    imageUrl: '',
    imageUrlLarge: '',
    styleOverrides: {},
  };
}
