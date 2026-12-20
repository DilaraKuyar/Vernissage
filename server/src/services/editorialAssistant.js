// Grounded Editorial Assistant for Vernissage Publishing Studio.
// Strict anti-hallucination rule: every sentence is synthesized EXCLUSIVELY from verified
// exhibition metadata, Met Museum / PhotoStudio artwork fields, curator wall texts, and real
// visitor comments. Unknown dates, provenance, or biographical claims are NEVER invented.

function cleanList(values) {
  return [...new Set(values.map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean))];
}

function formatList(items) {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function collectExhibitionFacts({ publication, exhibition, artworks, comments }) {
  const facts = [];
  const title = publication?.title || exhibition?.title || 'Untitled Exhibition';
  const curator = publication?.editorName || exhibition?.owner?.username || 'the curator';
  const artists = cleanList(artworks.map((a) => a.artist));
  const departments = cleanList(artworks.map((a) => a.department));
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
      `This catalogue accompanies “${ctx.title}”, curated by ${ctx.curator} and presented within a ${ctx.roomThemeLabel}. Bringing together ${artworks.length} selected ${artworks.length === 1 ? 'work' : 'works'}, the publication documents the exhibition's sequence, wall texts, and visual dialogue.`
    );
  } else if (tone === 'minimal') {
    paragraphs.push(
      `“${ctx.title}” brings together ${artworks.length} ${artworks.length === 1 ? 'work' : 'works'} selected by ${ctx.curator}. Conceived for a ${ctx.roomThemeLabel}, each plate in this issue is arranged to be read with unhurried attention.`
    );
  } else {
    paragraphs.push(
      `Curated by ${ctx.curator} for a ${ctx.roomThemeLabel}, “${ctx.title}” unfolds across ${artworks.length} carefully sequenced ${artworks.length === 1 ? 'plate' : 'plates'}. Designed as a lasting companion to the virtual room, this edition translates the pacing of the gallery walls onto the printed page.`
    );
  }

  if (exhibition?.description?.trim()) {
    paragraphs.push(exhibition.description.trim());
  }

  const scopeBits = [];
  if (ctx.artists.length > 0) {
    const shown = ctx.artists.slice(0, 4);
    scopeBits.push(
      `works by ${formatList(shown)}${ctx.artists.length > 4 ? ` and ${ctx.artists.length - 4} further contributors` : ''}`
    );
  }
  if (ctx.departments.length > 0) {
    scopeBits.push(`selections drawn from ${formatList(ctx.departments.slice(0, 3))}`);
  }
  if (ctx.cultures.length > 0) {
    scopeBits.push(`perspectives spanning ${formatList(ctx.cultures.slice(0, 3))}`);
  }

  if (scopeBits.length > 0) {
    paragraphs.push(
      `Across the following spreads, the reader encounters ${formatList(scopeBits)}. Every entry preserves the original cataloguing details and curator notes recorded in the exhibition.`
    );
  }

  if (comments.length > 0) {
    paragraphs.push(
      `Alongside the plates, this edition records ${comments.length} visitor ${comments.length === 1 ? 'reflection' : 'reflections'} from the exhibition guestbook, preserving how audiences responded to the room.`
    );
  }

  return {
    heading: tone === 'scholarly' ? 'Catalogue Introduction' : 'Editor’s Foreword',
    draft: paragraphs.join('\n\n'),
    groundedFacts: ctx.facts,
  };
}

function buildArtworkEssay({ artwork, tone }) {
  const facts = [];
  const title = artwork.title || 'Untitled';
  facts.push(`Title: ${title}`);
  if (artwork.artist) facts.push(`Artist: ${artwork.artist}`);
  if (artwork.date) facts.push(`Date: ${artwork.date}`);
  if (artwork.medium) facts.push(`Medium: ${artwork.medium}`);
  if (artwork.culture) facts.push(`Culture: ${artwork.culture}`);
  if (artwork.department) facts.push(`Department: ${artwork.department}`);
  if (artwork.wallText) facts.push('Curator wall text included');

  const lines = [];
  const byline = artwork.artist ? `by ${artwork.artist}` : 'by an unattributed maker';
  const dated = artwork.date ? ` (${artwork.date})` : '';

  if (tone === 'scholarly') {
    const metaClauses = [
      artwork.medium && `executed in ${artwork.medium}`,
      artwork.culture && `associated with ${artwork.culture}`,
      artwork.department && `catalogued under ${artwork.department}`,
    ].filter(Boolean);

    lines.push(
      `“${title}”${dated}, ${byline}${metaClauses.length ? `, is ${formatList(metaClauses)}` : ''}.`
    );
  } else if (tone === 'minimal') {
    const bits = [artwork.artist, artwork.date, artwork.medium].filter(Boolean);
    lines.push(
      bits.length > 0
        ? `“${title}” — ${bits.join(' · ')}.`
        : `“${title}” is presented here as a dedicated plate within the exhibition sequence.`
    );
  } else {
    const materialNote = artwork.medium
      ? ` Rendered in ${artwork.medium}, the work anchors its spread with quiet material presence.`
      : '';
    const deptNote = artwork.department
      ? ` Held within ${artwork.department}${artwork.culture ? ` (${artwork.culture})` : ''}, it enters into direct dialogue with the surrounding plates.`
      : artwork.culture
        ? ` Grounded in ${artwork.culture}, it adds a distinct visual cadence to the sequence.`
        : '';
    lines.push(`“${title}”${dated}, ${byline}, forms a focal point in this edition.${materialNote}${deptNote}`);
  }

  if (artwork.wallText?.trim()) {
    lines.push(`Curator’s wall note: ${artwork.wallText.trim()}`);
  }

  if (artwork.source === 'user' && artwork.styleTitle) {
    facts.push(`PhotoStudio style reference: ${artwork.styleTitle}`);
    lines.push(
      `Created in Vernissage PhotoStudio, this work interprets the curator's photograph through the painterly palette of “${artwork.styleTitle}”.`
    );
  }

  return {
    heading: title,
    draft: lines.join('\n\n'),
    groundedFacts: facts,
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
      ? `As a curatorial sequence, “${ctx.title}” organizes ${artworks.length} ${artworks.length === 1 ? 'object' : 'objects'} within a ${ctx.roomThemeLabel}. ${metWorksCount > 0 && userWorksCount > 0 ? `The exhibition pairs ${metWorksCount} historical museum works with ${userWorksCount} original PhotoStudio pieces, creating an explicit bridge between archival study and contemporary response.` : metWorksCount > 0 ? `Drawn entirely from The Met Open Access collection, the selection emphasizes formal continuity across ${ctx.departments.length > 0 ? formatList(ctx.departments.slice(0, 3)) : 'the chosen plates'}.` : `Composed of ${userWorksCount} original PhotoStudio works, the sequence functions as an intimate artist monograph.`}`
      : `Walking through “${ctx.title}”, ${ctx.curator} establishes a deliberate rhythm across ${artworks.length} ${artworks.length === 1 ? 'work' : 'works'}. Set against a ${ctx.roomThemeLabel}, the pacing balances solitary moments of close looking with broader thematic echoes.`
  );

  if (ctx.mediums.length > 0) {
    paragraphs.push(
      `Materially, the edition moves across ${formatList(ctx.mediums.slice(0, 4))}, allowing surface texture and tonal contrast to guide the reader from one spread to the next.`
    );
  }

  if (wallNotesCount > 0) {
    paragraphs.push(
      `The curator's voice remains present through ${wallNotesCount} dedicated wall ${wallNotesCount === 1 ? 'note' : 'notes'}, offering direct interpretive cues without overwhelming the visual stillness of the plates.`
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

// Main entry point: generates grounded editorial copy strictly from source data.
export function generateGroundedEditorial({
  mode,
  tone = 'editorial',
  publication,
  exhibition,
  artworks = [],
  comments = [],
  itemKey = '',
}) {
  if (mode === 'artwork_essay') {
    const artwork = artworks.find((a) => a.itemKey === itemKey) || artworks[0];
    if (!artwork) {
      return {
        heading: 'Plate Note',
        draft: 'Select an artwork on this page to generate a grounded plate essay from its catalogued metadata.',
        groundedFacts: [],
      };
    }
    return buildArtworkEssay({ artwork, tone });
  }

  if (mode === 'curatorial_review') {
    return buildCuratorialReview({ publication, exhibition, artworks, comments, tone });
  }

  return buildForeword({ publication, exhibition, artworks, comments, tone });
}
