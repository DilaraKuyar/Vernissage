// Professional Editorial Templates, Print Dimensions, Typography System, and Auto-Layout Engine
// inspired by Vogue, Kinfolk, and MoMA / Met Museum exhibition catalogues.

export const EDITORIAL_TEMPLATES = {
  'luxury-editorial': {
    id: 'luxury-editorial',
    name: 'Luxury Editorial',
    reference: 'Vogue · Harper’s Bazaar Art Issue',
    description:
      'Dramatic full-bleed plates, high-contrast serif headlines, generous ivory margins, and burnished gold hairlines.',
    typography: { headingFont: 'playfair', bodyFont: 'inter', scale: 'generous' },
    palette: { paper: '#fbf9f5', ink: '#141210', accent: '#a6844e', muted: '#6b6258' },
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
    description:
      'Archival rag paper tone, scholarly plate numbering, structured object captions, and balanced reference columns.',
    typography: { headingFont: 'cormorant', bodyFont: 'georgia', scale: 'classic' },
    palette: { paper: '#f6f2e9', ink: '#1c1a18', accent: '#52606d', muted: '#625d56' },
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
    description:
      'Warm linen paper, unhurried editorial whitespace, quiet olive accents, and restrained poetic pacing.',
    typography: { headingFont: 'playfair', bodyFont: 'inter', scale: 'classic' },
    palette: { paper: '#f4f0e8', ink: '#2b2622', accent: '#6b7456', muted: '#756d65' },
    printSpec: {
      pageSize: 'Letter',
      bleedMm: 3,
      marginMm: 20,
      colorProfile: 'CMYK-SWOP',
      cropMarks: true,
      highResImages: true,
    },
  },
  'avant-garde': {
    id: 'avant-garde',
    name: 'Avant-Garde',
    reference: 'Independent Art Press · Experimental Zine',
    description:
      'Bold off-axis grids, stark chalk and obsidian contrast, oversized display typography, and vermilion accents.',
    typography: { headingFont: 'didot', bodyFont: 'inter', scale: 'generous' },
    palette: { paper: '#f7f6f2', ink: '#111010', accent: '#b84a39', muted: '#5c5855' },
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
  playfair: { label: 'Playfair Display', css: '"Playfair Display", Georgia, serif' },
  cormorant: { label: 'Cormorant Archival', css: 'Georgia, "Times New Roman", serif' },
  didot: { label: 'Didot Editorial', css: '"Bodoni MT", Didot, "Playfair Display", serif' },
  inter: { label: 'Modern Grotesk', css: 'Inter, system-ui, sans-serif' },
};

export const BODY_FONTS = {
  inter: { label: 'Inter Sans', css: 'Inter, system-ui, sans-serif' },
  georgia: { label: 'Georgia Book', css: 'Georgia, "Times New Roman", serif' },
  garamond: { label: 'Garamond Classic', css: 'Garamond, Georgia, serif' },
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

  const seriesMatch = /,\s*(from (?:the )?series\b.*)$/i.exec(main);
  if (seriesMatch) {
    main = main.slice(0, seriesMatch.index).trim();
    seriesLine = seriesMatch[1]
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (seriesLine) {
      seriesLine = seriesLine.charAt(0).toUpperCase() + seriesLine.slice(1);
    }
  }

  const stripped = main.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const displayTitle = stripped.length >= 3 ? stripped : main;
  return { displayTitle, seriesLine };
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
  return {
    itemKey: a.itemKey || '',
    title: a.title || '',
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
    styleOverrides: isAvant ? { background: '#111010', textColor: '#f7f6f2' } : {},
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

  pages.push({
    id: 'page-foreword',
    type: 'foreword',
    layout: 'editorial-columns',
    kicker: isCatalogue ? 'Catalogue Essay' : 'Opening Essay',
    heading: isCatalogue ? 'Curatorial Introduction' : 'Editor’s Foreword',
    subheading: editorName ? `By ${editorName}` : '',
    body:
      editorNote?.trim() ||
      `“${title || 'This exhibition'}” gathers ${artworks.length} selected ${artworks.length === 1 ? 'work' : 'works'} into a dedicated print and digital monograph.`,
    quote: editorNote?.trim() ? editorNote.trim().slice(0, 160) : '',
    quoteAuthor: editorName || '',
    styleOverrides: {},
  });

  let i = 0;
  let plateNum = 1;
  while (i < artworks.length) {
    const work = artworks[i];
    const next = artworks[i + 1];
    const canPair = next && i > 0 && i % 3 === 1 && !work.wallText && !next.wallText;

    if (canPair) {
      const w1 = splitEditorialTitle(work.title);
      const w2 = splitEditorialTitle(next.title);
      pages.push({
        id: `page-diptych-${plateNum}`,
        type: 'diptych',
        layout: 'split-50',
        kicker: `Plates ${romanNumeral(plateNum)} & ${romanNumeral(plateNum + 1)}`,
        heading: `${w1.displayTitle} / ${w2.displayTitle}`,
        subheading: [work.artist, next.artist].filter(Boolean).join(' · '),
        body: [
          work.medium && `${w1.displayTitle}: ${work.medium}${work.date ? ` (${work.date})` : ''}.`,
          next.medium && `${w2.displayTitle}: ${next.medium}${next.date ? ` (${next.date})` : ''}.`,
        ]
          .filter(Boolean)
          .join('\n\n'),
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

    const { displayTitle, seriesLine } = splitEditorialTitle(work.title);
    const bodyLines = [];
    if (work.workSummary) bodyLines.push(work.workSummary);
    if (work.artistSummary) bodyLines.push(work.artistSummary);
    if (bodyLines.length === 0) {
      if (work.period) {
        bodyLines.push(
          `Created during the ${work.period}${work.culture ? ` in ${work.culture}` : ''}, the composition reflects the visual vocabulary of its era.`
        );
      } else if (work.artistBio) {
        bodyLines.push(
          `${work.artist || 'The artist'} (${work.artistBio}) shaped a body of work whose sensibility anchors this plate.`
        );
      } else {
        const era = [work.culture, work.date].filter(Boolean).join(', ');
        bodyLines.push(
          `${work.artist ? `Attributed to ${work.artist}` : 'Created by an unattributed maker'}${era ? ` (${era})` : ''}, this plate holds a quiet focal pause within the exhibition sequence.`
        );
      }
    }
    if (work.wallText?.trim()) bodyLines.push(work.wallText.trim());

    const isMonograph = plateNum === 1;
    const isFull = !isMonograph && plateNum % 3 === 0 && !work.wallText;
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
      kicker: isCatalogue ? `Cat. ${String(plateNum).padStart(2, '0')}` : `Plate ${romanNumeral(plateNum)}`,
      heading: displayTitle,
      subheading: [work.artist, work.date, seriesLine].filter(Boolean).join(' · '),
      body: bodyLines.join('\n\n'),
      quote: work.wallText?.trim() || '',
      quoteAuthor: editorName || '',
      imageUrl: work.imageUrl || '',
      imageUrlLarge: work.imageUrlLarge || '',
      artworkMeta: artworkMeta(work),
      styleOverrides:
        isAvant && plateNum % 4 === 0 ? { background: '#141210', textColor: '#f7f6f2' } : {},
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

  return pages;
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
