// Grounded Art-Historical Editorial Assistant for Vernissage Publishing Studio.
// Strict anti-hallucination rule: every paragraph is synthesized EXCLUSIVELY from verified
// Met Museum metadata (artistBio, period, medium, dimensions, tags, creditLine), official
// Wikidata/Wikipedia art-historical summaries, curator wall texts, and real visitor comments.
// Never repeats bloated Met titles robotically in body copy.

function cleanList(values) {
  return [...new Set(values.map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean))];
}

function formatList(items) {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

// Splits verbose Met titles like:
// "Storm below Mount Fuji (Sanka no haku u), from the series Thirty-six Views of Mount Fuji (Fugaku sanjūrokkei)"
// into a crisp display title ("Storm below Mount Fuji") and a clean series subtitle
// ("From the series Thirty-six Views of Mount Fuji") so headings never swallow half a page.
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

  // Strip parenthetical romanizations / alternate scripts from large display headings
  const stripped = main.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const displayTitle = stripped.length >= 3 ? stripped : main;

  return { displayTitle, seriesLine };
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
      `This monograph accompanies “${ctx.title}”, curated by ${ctx.curator} for a ${ctx.roomThemeLabel}. Assembling ${artworks.length} selected ${artworks.length === 1 ? 'work' : 'works'}, the edition traces the visual continuity and historical context behind the gallery sequence.`
    );
  } else if (tone === 'minimal') {
    paragraphs.push(
      `Conceived by ${ctx.curator} for a ${ctx.roomThemeLabel}, this issue gathers ${artworks.length} ${artworks.length === 1 ? 'plate' : 'plates'} meant to be encountered slowly — moving between solitary studies and broader visual echoes.`
    );
  } else {
    paragraphs.push(
      `Curated by ${ctx.curator} within a ${ctx.roomThemeLabel}, “${ctx.title}” translates the quiet cadence of the exhibition room onto the printed page. Across ${artworks.length} sequenced ${artworks.length === 1 ? 'plate' : 'plates'}, each spread gives its subject the stillness usually reserved for standing before a gallery wall.`
    );
  }

  if (exhibition?.description?.trim()) {
    paragraphs.push(exhibition.description.trim());
  }

  const scopeBits = [];
  if (ctx.artists.length > 0) {
    const shown = ctx.artists.slice(0, 4);
    scopeBits.push(
      `voices including ${formatList(shown)}${ctx.artists.length > 4 ? ` alongside ${ctx.artists.length - 4} further artists` : ''}`
    );
  }
  if (ctx.periods.length > 0) {
    scopeBits.push(`moments spanning ${formatList(ctx.periods.slice(0, 3))}`);
  } else if (ctx.cultures.length > 0) {
    scopeBits.push(`traditions drawn from ${formatList(ctx.cultures.slice(0, 3))}`);
  }

  if (scopeBits.length > 0) {
    paragraphs.push(
      `Taken together, the sequence brings into dialogue ${formatList(scopeBits)}. Every spread pairs archival provenance with the curator's interpretive pacing.`
    );
  }

  if (comments.length > 0) {
    paragraphs.push(
      `Closing the volume, ${comments.length} visitor ${comments.length === 1 ? 'reflection' : 'reflections'} from the exhibition guestbook capture how audiences responded to the room.`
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
  const { displayTitle, seriesLine } = splitEditorialTitle(artwork.title);
  facts.push(`Title: ${displayTitle}`);
  if (seriesLine) facts.push(`Series: ${seriesLine}`);
  if (artwork.artist) facts.push(`Artist: ${artwork.artist}`);
  if (artwork.artistBio) facts.push(`Artist biography: ${artwork.artistBio}`);
  if (artwork.date) facts.push(`Date: ${artwork.date}`);
  if (artwork.period) facts.push(`Period: ${artwork.period}`);
  if (artwork.medium) facts.push(`Medium: ${artwork.medium}`);
  if (artwork.dimensions) facts.push(`Dimensions: ${artwork.dimensions}`);
  if (artwork.culture) facts.push(`Culture: ${artwork.culture}`);
  if (artwork.department) facts.push(`Department: ${artwork.department}`);
  if (artwork.tags?.length) facts.push(`Catalogued motifs: ${artwork.tags.slice(0, 5).join(', ')}`);
  if (artwork.workSummary) facts.push('Wikipedia artwork historical context');
  if (artwork.artistSummary) facts.push('Wikipedia artist historical context');
  if (artwork.wallText) facts.push('Curator wall note included');

  const paragraphs = [];

  // 1. Lead with genuine art-historical narrative (Wikipedia artwork or artist context) — NEVER parroting the full title!
  if (artwork.workSummary) {
    paragraphs.push(artwork.workSummary);
  }

  if (artwork.artistSummary) {
    // Avoid repeating if workSummary already fills 2+ long sentences in minimal mode
    if (!(tone === 'minimal' && artwork.workSummary)) {
      paragraphs.push(artwork.artistSummary);
    }
  }

  // 2. Enrich with art-focused context from Met's period, artistBio, motifs (tags), and materiality — never duplicating the caption block
  const contextParts = [];
  if (artwork.period && !artwork.workSummary?.includes(artwork.period)) {
    contextParts.push(
      `Created during the ${artwork.period}${artwork.culture ? ` in ${artwork.culture}` : ''}, the composition reflects the visual vocabulary of its era.`
    );
  } else if (artwork.artistBio && !artwork.artistSummary) {
    contextParts.push(
      `${artwork.artist || 'The artist'} (${artwork.artistBio}) shaped a body of work whose sensibility anchors this plate.`
    );
  }

  if (artwork.tags?.length > 0) {
    const motifs = artwork.tags.slice(0, 4).map((t) => t.toLowerCase());
    contextParts.push(
      `Visual motifs recorded in the archival study center on ${formatList(motifs)}, inviting close attention to surface rhythm and spatial balance.`
    );
  }

  if (artwork.dimensions && tone === 'scholarly') {
    contextParts.push(
      `Measuring ${artwork.dimensions}, the physical scale of the work plays a quiet role in how its details unfold.`
    );
  }

  if (contextParts.length > 0) {
    paragraphs.push(contextParts.join(' '));
  }

  // 3. Fallback when neither Wikipedia nor rich Met fields are present (e.g. sparse or unattributed works)
  if (paragraphs.length === 0) {
    if (artwork.source === 'user') {
      const styleNote = artwork.styleTitle
        ? ` reinterpreting the curator’s original photograph through the tonal harmony and brushwork of “${artwork.styleTitle}”`
        : '';
      paragraphs.push(
        `Composed inside Vernissage PhotoStudio${styleNote}, this piece translates a personal moment into a tactile gallery plate.`
      );
    } else {
      const eraBits = [artwork.culture, artwork.date].filter(Boolean).join(', ');
      const makerPhrase = artwork.artist
        ? `Attributions link this plate to ${artwork.artist}`
        : 'Created by an unattributed maker';
      paragraphs.push(
        `${makerPhrase}${eraBits ? ` (${eraBits})` : ''}. Placed in this sequence for its formal stillness and tonal presence, the work rewards slow, unhurried looking.`
      );
    }
  }

  // 4. Curator's personal wall note (always highlighted gracefully when present)
  if (artwork.wallText?.trim()) {
    paragraphs.push(artwork.wallText.trim());
  }

  return {
    heading: displayTitle,
    draft: paragraphs.join('\n\n'),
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
      ? `As a curatorial sequence, “${ctx.title}” organizes ${artworks.length} ${artworks.length === 1 ? 'object' : 'objects'} within a ${ctx.roomThemeLabel}. ${metWorksCount > 0 && userWorksCount > 0 ? `The exhibition pairs ${metWorksCount} historical museum works with ${userWorksCount} original PhotoStudio pieces, creating an explicit bridge between archival study and contemporary response.` : metWorksCount > 0 ? `Drawn from The Met Open Access collection, the selection traces formal continuity across ${ctx.departments.length > 0 ? formatList(ctx.departments.slice(0, 3)) : 'the chosen plates'}.` : `Composed of ${userWorksCount} original PhotoStudio works, the sequence reads as an intimate artist monograph.`}`
      : `Walking through “${ctx.title}”, ${ctx.curator} establishes a deliberate rhythm across ${artworks.length} ${artworks.length === 1 ? 'work' : 'works'}. Set against a ${ctx.roomThemeLabel}, the pacing balances solitary moments of close looking with broader thematic echoes.`
  );

  if (ctx.mediums.length > 0) {
    paragraphs.push(
      `Materially, the edition moves across ${formatList(ctx.mediums.slice(0, 4))}, allowing surface texture and tonal contrast to guide the reader from one spread to the next.`
    );
  }

  if (wallNotesCount > 0) {
    paragraphs.push(
      `The curator's voice remains present through ${wallNotesCount} dedicated wall ${wallNotesCount === 1 ? 'note' : 'notes'}, offering quiet interpretive cues without crowding the plates.`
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
