// Grounded Editorial Assistant for Vernissage Publishing Studio (Wikidata + Wikipedia only).
// Strict rules:
//   - Cleans Met titles by removing (...) parentheticals and ", from the series..." suffixes.
//   - NEVER generates forced boilerplate/template sentences combining Met fields.
//   - Uses ONLY real Wikipedia summaries (first 2 complete sentences, ~250 chars) and curator wall notes.
//   - When no Wikipedia summary is found, leaves body empty so clean caption metadata speaks for itself.
//   - Deduplicates Wikipedia summaries across pages in the same issue.

function cleanList(values) {
  return [...new Set(values.map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean))];
}

function formatList(items) {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function createUsageTracker() {
  return {
    summaries: new Set(),
  };
}

function normalizeKey(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function takeIfUnused(tracker, text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return '';
  if (!tracker) return trimmed;
  const key = normalizeKey(trimmed);
  if (!key || tracker.summaries.has(key)) return '';
  tracker.summaries.add(key);
  return trimmed;
}

// Strips (...) parentheticals and everything from ", from " onward.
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

// Short section heading for side-by-side diptych pages:
// Shared department name when both artworks belong to the same department, otherwise "Curated Pairing".
export function sharedDiptychHeading(primary, secondary) {
  const d1 = (primary?.department || '').trim();
  const d2 = (secondary?.department || '').trim();
  if (d1 && d2 && d1.toLowerCase() === d2.toLowerCase()) return d1;
  return 'Curated Pairing';
}

function collectExhibitionFacts({ publication, exhibition, artworks, comments }) {
  const facts = [];
  const title = publication?.title || exhibition?.title || 'Untitled Exhibition';
  const curator = publication?.editorName || exhibition?.owner?.username || 'the curator';
  const artists = cleanList(artworks.map((a) => a.artist));
  const departments = cleanList(artworks.map((a) => a.department));
  const periods = cleanList(artworks.map((a) => a.period));
  const cultures = cleanList(artworks.map((a) => a.culture));
  const dates = cleanList(artworks.map((a) => a.date));
  const mediums = cleanList(artworks.map((a) => a.medium));
  const roomThemeLabel = {
    white: 'bright white-cube gallery',
    dark: 'intimate dark-walled salon',
    warm: 'warm stone gallery',
  }[exhibition?.roomTheme || 'white'];

  facts.push(`Exhibition title: ${title}`);
  facts.push(`Curator / Editor: ${curator}`);
  facts.push(`Selected works: ${artworks.length}`);
  if (artists.length > 0) facts.push(`Artists represented: ${artists.slice(0, 6).join(', ')}`);
  if (periods.length > 0) facts.push(`Historical periods: ${periods.slice(0, 4).join(', ')}`);
  if (departments.length > 0) facts.push(`Departments: ${departments.join(', ')}`);
  if (cultures.length > 0) facts.push(`Cultures: ${cultures.slice(0, 5).join(', ')}`);
  if (dates.length > 0) facts.push(`Recorded dates: ${dates.slice(0, 5).join(', ')}`);
  if (exhibition?.description) facts.push('Curator exhibition statement included');
  if (comments.length > 0) facts.push(`Visitor comments referenced: ${comments.length}`);

  return {
    facts,
    title,
    curator,
    artists,
    periods,
    departments,
    cultures,
    dates,
    mediums,
    roomThemeLabel,
  };
}

function buildForeword({ publication, exhibition, artworks, comments, tone }) {
  const ctx = collectExhibitionFacts({ publication, exhibition, artworks, comments });
  const paragraphs = [];

  if (tone === 'scholarly') {
    paragraphs.push(
      `This monograph accompanies “${ctx.title}”, curated by ${ctx.curator} for a ${ctx.roomThemeLabel}. Bringing together ${artworks.length} selected ${artworks.length === 1 ? 'work' : 'works'}, the edition traces the visual sequence of the gallery room.`
    );
  } else if (tone === 'minimal') {
    paragraphs.push(
      `Curated by ${ctx.curator} for a ${ctx.roomThemeLabel}, this issue gathers ${artworks.length} ${artworks.length === 1 ? 'plate' : 'plates'}.`
    );
  } else {
    paragraphs.push(
      `Curated by ${ctx.curator} within a ${ctx.roomThemeLabel}, “${ctx.title}” translates the exhibition room onto the printed page across ${artworks.length} sequenced ${artworks.length === 1 ? 'plate' : 'plates'}.`
    );
  }

  if (exhibition?.description?.trim()) {
    paragraphs.push(exhibition.description.trim());
  }

  if (ctx.artists.length > 0) {
    const shown = ctx.artists.slice(0, 4);
    paragraphs.push(
      `Featured artists include ${formatList(shown)}${ctx.artists.length > 4 ? ` alongside ${ctx.artists.length - 4} additional makers` : ''}.`
    );
  }

  if (comments.length > 0) {
    paragraphs.push(
      `Closing the issue, ${comments.length} visitor ${comments.length === 1 ? 'reflection' : 'reflections'} from the guestbook record audience responses to the room.`
    );
  }

  return {
    heading: tone === 'scholarly' ? 'Catalogue Introduction' : 'Editor’s Foreword',
    draft: paragraphs.join('\n\n'),
    groundedFacts: ctx.facts,
  };
}

function buildArtworkEssay({ artwork, usedTracker = null }) {
  const facts = [];
  const { displayTitle } = splitEditorialTitle(artwork.title);
  facts.push(`Title: ${displayTitle}`);
  if (artwork.artist) facts.push(`Artist: ${artwork.artist}`);
  if (artwork.date) facts.push(`Date: ${artwork.date}`);
  if (artwork.medium) facts.push(`Medium: ${artwork.medium}`);
  if (artwork.department) facts.push(`Department: ${artwork.department}`);
  if (artwork.sourceName) facts.push(`Source: ${artwork.sourceName}`);
  if (artwork.wallText) facts.push('Curator wall note included');

  const paragraphs = [];
  const extendedParagraphs = [];

  // Concise Wikipedia summary (first 2 complete sentences ~250 chars) for image+text plates
  const wikiText = artwork.summary || artwork.workSummary || artwork.artistSummary || '';
  const uniqueWiki = takeIfUnused(usedTracker, wikiText);
  if (uniqueWiki) {
    paragraphs.push(uniqueWiki);
  }

  // Rich multi-sentence Wikipedia essay (~520-680 chars) for dedicated full-page facing essays
  const extendedWiki = artwork.extendedSummary || uniqueWiki || '';
  if (extendedWiki && uniqueWiki) {
    extendedParagraphs.push(extendedWiki);
  } else if (extendedWiki) {
    const uniqueExtended = takeIfUnused(usedTracker, extendedWiki);
    if (uniqueExtended) extendedParagraphs.push(uniqueExtended);
  }

  // Curator's own wall note when provided
  if (artwork.wallText?.trim()) {
    paragraphs.push(artwork.wallText.trim());
    extendedParagraphs.push(artwork.wallText.trim());
  }

  // If no Wikipedia summary and no wall note exist, return empty draft — NO forced boilerplate!
  return {
    heading: displayTitle,
    draft: paragraphs.join('\n\n'),
    extendedDraft: extendedParagraphs.join('\n\n') || paragraphs.join('\n\n'),
    groundedFacts: facts,
  };
}

function buildDiptychEssay({ primary, secondary, usedTracker = null }) {
  const heading = sharedDiptychHeading(primary, secondary);
  const facts = [];
  const paragraphs = [];

  for (const work of [primary, secondary].filter(Boolean)) {
    if (work.artist) facts.push(`Artist: ${work.artist}`);
    if (work.department) facts.push(`Department: ${work.department}`);
    const wikiText = work.summary || work.workSummary || work.artistSummary || '';
    const unique = takeIfUnused(usedTracker, wikiText);
    if (unique) paragraphs.push(unique);
  }

  return {
    heading,
    draft: paragraphs.join('\n\n'),
    groundedFacts: cleanList(facts),
  };
}

function buildCuratorialReview({ publication, exhibition, artworks, comments, tone }) {
  const ctx = collectExhibitionFacts({ publication, exhibition, artworks, comments });
  const wallNotesCount = artworks.filter((a) => a.wallText?.trim()).length;
  const userWorksCount = artworks.filter((a) => a.source === 'user').length;
  const metWorksCount = artworks.length - userWorksCount;

  const facts = [
    ...ctx.facts,
    `Works with curator wall notes: ${wallNotesCount}/${artworks.length}`,
    `Met Open Access works: ${metWorksCount}, PhotoStudio works: ${userWorksCount}`,
  ];

  const paragraphs = [];
  paragraphs.push(
    tone === 'scholarly'
      ? `As a curatorial sequence, “${ctx.title}” organizes ${artworks.length} ${artworks.length === 1 ? 'object' : 'objects'} within a ${ctx.roomThemeLabel}. ${metWorksCount > 0 && userWorksCount > 0 ? `The exhibition pairs ${metWorksCount} museum works with ${userWorksCount} PhotoStudio pieces.` : metWorksCount > 0 ? `Drawn from The Met Open Access collection, the selection spans ${ctx.departments.length > 0 ? formatList(ctx.departments.slice(0, 3)) : 'the chosen plates'}.` : `Composed of ${userWorksCount} original PhotoStudio works, the sequence reads as an artist monograph.`}`
      : `Walking through “${ctx.title}”, ${ctx.curator} establishes a deliberate rhythm across ${artworks.length} ${artworks.length === 1 ? 'work' : 'works'} inside a ${ctx.roomThemeLabel}.`
  );

  if (wallNotesCount > 0) {
    paragraphs.push(
      `The curator's voice appears through ${wallNotesCount} dedicated wall ${wallNotesCount === 1 ? 'note' : 'notes'}.`
    );
  }

  if (comments.length > 0) {
    const sample = comments[0];
    paragraphs.push(
      `Visitor engagement underscores the exhibition's resonance — as ${sample.author?.username || 'a visitor'} noted in the gallery guestbook: “${sample.text.trim()}”.`
    );
  }

  return {
    heading: 'Curatorial Assessment',
    draft: paragraphs.join('\n\n'),
    groundedFacts: facts,
  };
}

// Main entry point: generates grounded editorial copy strictly from Wikidata + Wikipedia + exhibition data.
export function generateGroundedEditorial({
  mode,
  tone = 'editorial',
  publication,
  exhibition,
  artworks = [],
  comments = [],
  itemKey = '',
  secondaryItemKey = '',
  usedTracker = null,
}) {
  if (mode === 'diptych_essay') {
    const primary = artworks.find((a) => a.itemKey === itemKey) || artworks[0];
    const secondary = artworks.find((a) => a.itemKey === secondaryItemKey) || artworks[1];
    return buildDiptychEssay({ primary, secondary, usedTracker });
  }

  if (mode === 'artwork_essay') {
    const artwork = artworks.find((a) => a.itemKey === itemKey) || artworks[0];
    if (!artwork) {
      return {
        heading: 'Plate Note',
        draft: '',
        groundedFacts: [],
      };
    }
    return buildArtworkEssay({ artwork, usedTracker });
  }

  if (mode === 'curatorial_review') {
    return buildCuratorialReview({ publication, exhibition, artworks, comments, tone });
  }

  return buildForeword({ publication, exhibition, artworks, comments, tone });
}
