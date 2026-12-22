// Editorial Publishing Studio controller (/api/publications):
// Create a magazine/catalogue from an existing exhibition, save drafts, publish publicly or privately,
// load full hydrated source artworks & comments, and run the grounded editorial assistant.
import { Comment } from '../models/Comment.js';
import { Exhibition, itemKeyOf } from '../models/Exhibition.js';
import { Follow } from '../models/Follow.js';
import { Publication } from '../models/Publication.js';
import { User, normalizeSettings } from '../models/User.js';
import { UserArtwork, userArtworkImageUrl } from '../models/UserArtwork.js';
import {
  fetchArtworkHistoricalContext,
  splitCompleteSentences,
  trimToEditorialSentences,
} from '../services/artContextService.js';
import {
  createUsageTracker,
  generateGroundedEditorial,
  splitEditorialTitle,
} from '../services/editorialAssistant.js';
import { enrichCachedArtwork, getObjects } from '../services/metService.js';
import { ApiError } from '../utils/ApiError.js';

const TEMPLATE_DEFAULTS = {
  'luxury-editorial': {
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

// Loads rich artwork metadata (artistBio, period, medium, dimensions, tags, Wikipedia context) + visitor comments
async function hydrateExhibitionSources(exhibition, { withArtContext = false } = {}) {
  const sortedItems = [...(exhibition.items ?? [])].sort((a, b) => a.slot - b.slot);
  const metIds = sortedItems.filter((i) => i.source === 'met').map((i) => i.metObjectId);
  const userIds = sortedItems.filter((i) => i.source === 'user').map((i) => i.userArtworkId);

  const [userArtworks, comments] = await Promise.all([
    userIds.length
      ? UserArtwork.find({ _id: { $in: userIds } }).populate('owner', 'username')
      : [],
    Comment.find({ exhibition: exhibition._id })
      .sort({ createdAt: -1 })
      .limit(12)
      .populate('author', 'username'),
  ]);

  const styleIds = userArtworks.map((a) => a.styleMetObjectId).filter(Boolean);
  let metDocs =
    metIds.length || styleIds.length ? await getObjects([...metIds, ...styleIds]) : [];

  if (withArtContext && metDocs.length > 0) {
    metDocs = await Promise.all(metDocs.map((doc) => enrichCachedArtwork(doc)));
  }

  const metById = new Map(metDocs.map((a) => [a.metObjectId, a]));
  const userById = new Map(userArtworks.map((a) => [a._id.toString(), a]));

  const artworks = [];
  for (const item of sortedItems) {
    const key = itemKeyOf(item);
    if (item.source === 'met') {
      const a = metById.get(item.metObjectId);
      if (!a) continue;
      artworks.push({
        source: 'met',
        itemKey: key,
        slot: item.slot,
        metObjectId: a.metObjectId,
        title: a.title || 'Untitled',
        artist: a.artist || '',
        artistBio: a.artistBio || '',
        date: a.date || '',
        period: a.period || '',
        medium: a.medium || '',
        dimensions: a.dimensions || '',
        culture: a.culture || '',
        department: a.department || '',
        creditLine: a.creditLine || '',
        tags: Array.isArray(a.tags) ? a.tags : [],
        artistWikidataUrl: a.artistWikidataUrl || '',
        objectWikidataUrl: a.objectWikidataUrl || '',
        wallText: item.wallText || '',
        imageUrl: `/api/collection/image/${a.metObjectId}?size=small`,
        imageUrlLarge: `/api/collection/image/${a.metObjectId}?size=large`,
      });
    } else {
      const u = item.userArtworkId ? userById.get(item.userArtworkId.toString()) : null;
      if (!u) continue;
      const style = u.styleMetObjectId ? metById.get(u.styleMetObjectId) : null;
      const url = userArtworkImageUrl(u);
      artworks.push({
        source: 'user',
        itemKey: key,
        slot: item.slot,
        userArtworkId: u._id,
        title: u.title || 'Untitled',
        artist: u.owner?.username || '',
        artistBio: '',
        date: '',
        period: '',
        medium: style ? `Digital oil study inspired by ${style.title}` : 'PhotoStudio work',
        dimensions: '',
        culture: '',
        department: 'Vernissage Studio',
        creditLine: '',
        tags: [],
        styleTitle: style?.title || null,
        wallText: item.wallText || '',
        imageUrl: url,
        imageUrlLarge: url,
      });
    }
  }

  if (withArtContext && artworks.length > 0) {
    const contexts = await Promise.all(
      artworks.map((work) => fetchArtworkHistoricalContext(work))
    );
    artworks.forEach((work, idx) => {
      work.summary = contexts[idx]?.summary || '';
      work.extendedSummary = contexts[idx]?.extendedSummary || contexts[idx]?.summary || '';
      work.workSummary = contexts[idx]?.workSummary || '';
      work.artistSummary = contexts[idx]?.artistSummary || '';
      work.sourceName = contexts[idx]?.sourceName || '';
      work.sourceUrl = contexts[idx]?.sourceUrl || '';
    });
  }

  const formattedComments = comments.map((c) => ({
    _id: c._id,
    text: c.text,
    author: { username: c.author?.username || 'Visitor' },
    createdAt: c.createdAt,
  }));

  return { artworks, comments: formattedComments };
}

function clamp(value, max) {
  if (typeof value !== 'string') return '';
  return value.length > max ? value.slice(0, max) : value;
}

function plainSubdoc(value) {
  if (!value) return {};
  return typeof value.toObject === 'function' ? value.toObject() : value;
}

function artworkMetaPayload(a) {
  const { displayTitle } = splitEditorialTitle(a.title);
  return {
    itemKey: clamp(a.itemKey, 120),
    title: clamp(displayTitle, 240),
    artist: clamp(a.artist, 200),
    date: clamp(a.date, 120),
    medium: clamp(a.medium, 300),
    culture: clamp(a.culture, 160),
    department: clamp(a.department, 160),
    wallText: clamp(a.wallText, 600),
  };
}

function splitServerBodyAtSentenceBoundary(text = '', maxChars = 460) {
  const paragraphs = String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const units = [];
  paragraphs.forEach((para, paragraphIndex) => {
    splitCompleteSentences(para).forEach((s) => units.push({ paragraphIndex, text: s }));
  });
  if (units.length === 0) return { fitted: '', remainder: '' };

  const fitted = [];
  let len = 0;
  let splitIdx = 0;
  for (let idx = 0; idx < units.length; idx += 1) {
    const u = units[idx];
    const prev = fitted[fitted.length - 1];
    const sep = !prev ? 0 : u.paragraphIndex !== prev.paragraphIndex ? 2 : 1;
    if (fitted.length > 0 && len + sep + u.text.length > maxChars) break;
    fitted.push(u);
    len += sep + u.text.length;
    splitIdx = idx + 1;
  }

  const joinUnits = (slice) => {
    const groups = [];
    let curIdx = null;
    let parts = [];
    for (const u of slice) {
      if (curIdx !== null && u.paragraphIndex !== curIdx) {
        groups.push(parts.join(' '));
        parts = [];
      }
      curIdx = u.paragraphIndex;
      parts.push(u.text);
    }
    if (parts.length) groups.push(parts.join(' '));
    return groups.join('\n\n');
  };

  return {
    fitted: joinUnits(fitted),
    remainder: joinUnits(units.slice(splitIdx)),
  };
}

function estimateServerPageBudget(page, template = 'luxury-editorial') {
  const preset = TEMPLATE_DEFAULTS[template] || TEMPLATE_DEFAULTS['luxury-editorial'];
  const pageSize = preset.printSpec?.pageSize || 'ArtBook';
  const scale = preset.typography?.scale || 'classic';
  const sizeFactor =
    pageSize === 'Square' ? 0.72 : pageSize === 'Letter' ? 0.96 : pageSize === 'A4' ? 1.06 : 1;
  const scaleFactor = scale === 'generous' ? 0.86 : scale === 'compact' ? 1.16 : 1;
  const headingPenalty = Math.max(0, ((page.heading || '').length - 36) * 2.2);

  let base = 480;
  if (page.type === 'foreword') base = page.quote ? 560 : 720;
  else if (page.type === 'voices') base = 520;
  else if (page.type === 'plate-editorial') {
    base = page.layout === 'monograph-spread' ? 310 : page.layout === 'centered-plate' ? 290 : 320;
  } else if (page.type === 'diptych') base = 210;
  else if (page.type === 'colophon') base = 460;
  else return Infinity;

  return Math.max(170, Math.round(base * sizeFactor * scaleFactor - headingPenalty));
}

function paginateServerPages(pages, template = 'luxury-editorial') {
  const out = [];
  for (const page of pages) {
    if (
      !page ||
      page.type === 'cover' ||
      page.type === 'toc' ||
      page.type === 'plate-full' ||
      page.type === 'quote' ||
      !page.body?.trim()
    ) {
      out.push(page);
      continue;
    }

    const firstBudget = estimateServerPageBudget(page, template);
    if (page.body.trim().length <= firstBudget) {
      out.push(page);
      continue;
    }

    const { fitted, remainder } = splitServerBodyAtSentenceBoundary(page.body, firstBudget);
    if (
      !remainder ||
      (remainder.length < 130 && page.body.trim().length <= Math.round(firstBudget * 1.24))
    ) {
      out.push(page);
      continue;
    }

    out.push({
      ...page,
      body: fitted,
      ...(page.type === 'foreword' ? { quote: '' } : {}),
    });

    const contBudget = estimateServerPageBudget(
      { type: 'foreword', heading: page.heading, quote: '' },
      template
    );
    let rest = remainder;
    let part = 2;
    while (rest && part <= 12) {
      const split = splitServerBodyAtSentenceBoundary(rest, contBudget);
      const isLast = !split.remainder;
      out.push({
        id: `${page.id}-cont-${part}`,
        type: page.type === 'voices' ? 'voices' : 'foreword',
        layout: 'asymmetric-left',
        kicker: clamp(page.kicker ? `${page.kicker} · Cont.` : 'Continued', 120),
        heading: clamp(page.heading || 'Continued', 200),
        subheading: clamp(
          part === 2
            ? page.subheading || 'Continued'
            : `${page.subheading ? `${page.subheading} · ` : ''}Part ${part}`,
          260
        ),
        body: clamp(split.fitted, 6000),
        quote: isLast && page.type === 'foreword' ? page.quote || '' : '',
        quoteAuthor: page.quoteAuthor || '',
        imageUrl: '',
        imageUrlLarge: '',
        artworkMeta: page.artworkMeta || null,
        styleOverrides: {},
      });
      rest = split.remainder;
      part += 1;
    }
  }
  return out;
}

// Builds an initial curated multi-page editorial layout from exhibition data
function composeInitialPages({ title, subtitle, issueNumber, publicationDate, editorName, exhibition, artworks, comments, template }) {
  const pages = [];
  const coverWork =
    artworks.find((a) => a.metObjectId && a.metObjectId === exhibition.coverMetObjectId) ||
    artworks[0] ||
    null;

  pages.push({
    id: 'page-cover',
    type: 'cover',
    layout: template === 'avant-garde' ? 'avant-collage' : 'full-bleed',
    kicker: clamp(`${issueNumber} · ${publicationDate}`, 120),
    heading: clamp(title, 200),
    subheading: clamp(subtitle || `Curated by ${editorName}`, 260),
    body: '',
    quote: '',
    quoteAuthor: clamp(editorName, 120),
    imageUrl: coverWork?.imageUrl || '',
    imageUrlLarge: coverWork?.imageUrlLarge || '',
    artworkMeta: coverWork ? artworkMetaPayload(coverWork) : null,
    styleOverrides: {},
  });

  // Table of Contents
  const tocLines = [
    '01 · Editor’s Foreword',
    ...artworks.map((a, idx) => {
      const { displayTitle } = splitEditorialTitle(a.title);
      return `${String(idx + 2).padStart(2, '0')} · Plate ${romanNumeral(idx + 1)} — ${displayTitle}`;
    }),
    ...(comments.length > 0 ? [`${String(artworks.length + 2).padStart(2, '0')} · Visitor Voices`] : []),
  ];
  pages.push({
    id: 'page-toc',
    type: 'toc',
    layout: 'editorial-columns',
    kicker: 'Contents',
    heading: 'In This Edition',
    subheading: `${artworks.length} Selected Plates`,
    body: clamp(tocLines.join('\n'), 6000),
    quote: '',
    quoteAuthor: '',
    imageUrl: artworks[1]?.imageUrl || coverWork?.imageUrl || '',
    imageUrlLarge: artworks[1]?.imageUrlLarge || coverWork?.imageUrlLarge || '',
    styleOverrides: {},
  });

  // Foreword (grounded in exhibition metadata)
  const foreword = generateGroundedEditorial({
    mode: 'foreword',
    tone: template === 'museum-catalogue' ? 'scholarly' : 'editorial',
    publication: { title, editorName },
    exhibition,
    artworks,
    comments,
  });
  pages.push({
    id: 'page-foreword',
    type: 'foreword',
    layout: 'editorial-columns',
    kicker: 'Opening Essay',
    heading: clamp(foreword.heading, 200),
    subheading: clamp(`By ${editorName}`, 260),
    body: clamp(foreword.draft, 6000),
    quote: clamp(
      exhibition.description ? trimToEditorialSentences(exhibition.description, 1, 180) : '',
      1000
    ),
    quoteAuthor: clamp(editorName, 120),
    styleOverrides: {},
  });

  // Dynamic plate sequence: alternates asymmetric spreads, full-bleed plates, and diptych pairs
  // Shared tracker ensures NO artist profile, art movement explanation, or sentence repeats across the issue.
  const usedTracker = createUsageTracker();
  let i = 0;
  let plateNum = 1;
  while (i < artworks.length) {
    const work = artworks[i];
    const next = artworks[i + 1];
    const canPair =
      next &&
      i > 0 &&
      i % 3 === 1 &&
      !work.wallText &&
      !next.wallText;

    if (canPair) {
      const diptychEssay = generateGroundedEditorial({
        mode: 'diptych_essay',
        tone: template === 'museum-catalogue' ? 'scholarly' : 'editorial',
        publication: { title, editorName },
        exhibition,
        artworks,
        comments,
        itemKey: work.itemKey,
        secondaryItemKey: next.itemKey,
        usedTracker,
      });
      pages.push({
        id: `page-diptych-${plateNum}`,
        type: 'diptych',
        layout: 'split-50',
        kicker: `Plates ${romanNumeral(plateNum)} & ${romanNumeral(plateNum + 1)}`,
        heading: clamp(diptychEssay.heading, 120),
        subheading: '',
        body: clamp(diptychEssay.draft, 6000),
        imageUrl: work.imageUrl,
        imageUrlLarge: work.imageUrlLarge,
        secondaryImageUrl: next.imageUrl,
        secondaryImageUrlLarge: next.imageUrlLarge,
        artworkMeta: artworkMetaPayload(work),
        secondaryArtworkMeta: artworkMetaPayload(next),
        styleOverrides: {},
      });
      i += 2;
      plateNum += 2;
      continue;
    }

    const essay = generateGroundedEditorial({
      mode: 'artwork_essay',
      tone: template === 'museum-catalogue' ? 'scholarly' : 'editorial',
      publication: { title, editorName },
      exhibition,
      artworks,
      comments,
      itemKey: work.itemKey,
      usedTracker,
    });
    const { displayTitle } = splitEditorialTitle(work.title);
    const subheadingText = [work.artist, work.date].filter(Boolean).join(' · ');
    const kickerLabel =
      template === 'museum-catalogue'
        ? `Cat. ${String(plateNum).padStart(2, '0')}`
        : `Plate ${romanNumeral(plateNum)}`;
    const bodyText = clamp(essay.draft, 6000).trim();
    const extendedBodyText = clamp(essay.extendedDraft || essay.draft, 6000).trim();

    const isMonographFeature = plateNum === 1;
    const isLeftSpreadSlot = pages.length % 2 === 1;
    const useFacingPlateEssaySpread =
      !isMonographFeature &&
      extendedBodyText.length >= 240 &&
      ((template === 'luxury-editorial' && isLeftSpreadSlot) || extendedBodyText.length > 300);

    if (useFacingPlateEssaySpread) {
      pages.push({
        id: `page-plate-${plateNum}`,
        type: 'plate-full',
        layout: 'full-bleed',
        kicker: kickerLabel,
        heading: clamp(displayTitle, 200),
        subheading: clamp(subheadingText, 260),
        body: '',
        quote: '',
        quoteAuthor: clamp(editorName, 120),
        imageUrl: work.imageUrl,
        imageUrlLarge: work.imageUrlLarge,
        artworkMeta: artworkMetaPayload(work),
        styleOverrides: {},
      });
      pages.push({
        id: `page-plate-${plateNum}-essay`,
        type: 'foreword',
        layout: 'asymmetric-left',
        kicker: clamp(`${kickerLabel} · Essay`, 120),
        heading: clamp(displayTitle, 200),
        subheading: clamp([work.artist, work.date, work.medium].filter(Boolean).join(' · '), 260),
        body: extendedBodyText,
        quote: clamp(work.wallText || '', 1000),
        quoteAuthor: clamp(editorName, 120),
        imageUrl: '',
        imageUrlLarge: '',
        artworkMeta: artworkMetaPayload(work),
        styleOverrides: {},
      });
      i += 1;
      plateNum += 1;
      continue;
    }

    const isFullPlate = !isMonographFeature && plateNum % 3 === 0 && !work.wallText && !bodyText;
    pages.push({
      id: `page-plate-${plateNum}`,
      type: isFullPlate ? 'plate-full' : 'plate-editorial',
      layout: isMonographFeature
        ? 'monograph-spread'
        : isFullPlate
          ? 'full-bleed'
          : plateNum % 2 === 1
            ? 'asymmetric-left'
            : 'asymmetric-right',
      kicker: kickerLabel,
      heading: clamp(displayTitle, 200),
      subheading: clamp(subheadingText, 260),
      body: bodyText,
      quote: clamp(work.wallText || '', 1000),
      quoteAuthor: clamp(editorName, 120),
      imageUrl: work.imageUrl,
      imageUrlLarge: work.imageUrlLarge,
      artworkMeta: artworkMetaPayload(work),
      styleOverrides: {},
    });
    i += 1;
    plateNum += 1;
  }

  // Visitor Voices spread when the exhibition has real comments
  if (comments.length > 0) {
    const formatted = comments
      .slice(0, 6)
      .map((c) => `“${c.text.trim()}” — ${c.author.username}`)
      .join('\n\n');
    pages.push({
      id: 'page-voices',
      type: 'voices',
      layout: 'editorial-columns',
      kicker: 'Exhibition Guestbook',
      heading: 'Visitor Voices',
      subheading: `${comments.length} Recorded Reflections`,
      body: clamp(formatted, 6000),
      quote: clamp(comments[0].text.trim(), 1000),
      quoteAuthor: clamp(comments[0].author.username, 120),
      styleOverrides: {},
    });
  }

  // Colophon
  pages.push({
    id: 'page-colophon',
    type: 'colophon',
    layout: 'centered-plate',
    kicker: 'Colophon',
    heading: clamp(title, 200),
    subheading: clamp(`${issueNumber} · ${publicationDate}`, 260),
    body: clamp(
      `Edited and curated by ${editorName} on Vernissage Editorial Publishing Studio.\n\nMuseum artworks courtesy of The Metropolitan Museum of Art Open Access Collection. All wall notes and essays remain the work of the curator.`,
      6000
    ),
    quote: '',
    quoteAuthor: '',
    styleOverrides: {},
  });

  return { pages: paginateServerPages(pages, template), coverWork };
}

function serializeSummary(pub) {
  const obj = pub.toObject();
  delete obj.__v;
  const pageCount = Array.isArray(obj.pages) ? obj.pages.length : 0;
  delete obj.pages;
  return {
    ...obj,
    pageCount,
  };
}

function isOwnerOrAdmin(user, pub) {
  if (!user) return false;
  const ownerId = (pub.owner?._id ?? pub.owner).toString();
  return user.role === 'admin' || ownerId === user._id.toString();
}

// POST /api/publications
export async function createPublication(req, res) {
  const { exhibitionId, template, title: customTitle, subtitle, issueNumber } = req.body;
  const exhibition = await Exhibition.findById(exhibitionId).populate('owner', 'username');
  if (!exhibition) throw new ApiError(404, 'NOT_FOUND', 'Exhibition not found.');

  if (exhibition.owner?._id?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'FORBIDDEN', 'You can only create publications from your own exhibitions.');
  }

  const { artworks, comments } = await hydrateExhibitionSources(exhibition, {
    withArtContext: true,
  });
  const existingCount = await Publication.countDocuments({ owner: req.user._id });
  const presets = TEMPLATE_DEFAULTS[template] || TEMPLATE_DEFAULTS['luxury-editorial'];

  const pubTitle = clamp(customTitle || exhibition.title || 'Untitled Edition', 120);
  const pubSubtitle = clamp(
    subtitle ||
      (exhibition.description
        ? trimToEditorialSentences(exhibition.description, 1, 140)
        : 'An Exhibition Monograph'),
    200
  );
  const pubIssue = clamp(issueNumber || `Issue No. ${String(existingCount + 1).padStart(2, '0')}`, 40);
  const pubDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const editorName = clamp(req.user.username || 'Curator', 80);

  const { pages, coverWork } = composeInitialPages({
    title: pubTitle,
    subtitle: pubSubtitle,
    issueNumber: pubIssue,
    publicationDate: pubDate,
    editorName,
    exhibition,
    artworks,
    comments,
    template,
  });

  const publication = await Publication.create({
    owner: req.user._id,
    exhibition: exhibition._id,
    status: 'draft',
    visibility: 'private',
    title: pubTitle,
    subtitle: pubSubtitle,
    issueNumber: pubIssue,
    publicationDate: pubDate,
    editorName,
    editorNote: exhibition.description || '',
    coverImageUrl: coverWork?.imageUrl || '',
    coverImageUrlLarge: coverWork?.imageUrlLarge || '',
    coverItemKey: coverWork?.itemKey || '',
    template,
    typography: presets.typography,
    palette: presets.palette,
    printSpec: presets.printSpec,
    includedItemKeys: artworks.map((a) => a.itemKey),
    pages,
  });

  await publication.populate('owner', 'username');

  res.status(201).json({
    publication: publication.toObject(),
    sourceArtworks: artworks,
    sourceComments: comments,
  });
}

// GET /api/publications/mine
export async function listMyPublications(req, res) {
  const pubs = await Publication.find({ owner: req.user._id })
    .sort({ updatedAt: -1 })
    .populate('exhibition', 'title status');
  res.json({ items: pubs.map(serializeSummary) });
}

// GET /api/publications/curator/:username
export async function listPublicByCurator(req, res) {
  const user = await User.findOne({ username: req.params.username }).select(
    '_id username isActive settings'
  );
  if (!user || user.isActive === false) {
    throw new ApiError(404, 'NOT_FOUND', 'Curator not found.');
  }

  const selfOrAdmin =
    req.user && (req.user.role === 'admin' || req.user._id.toString() === user._id.toString());
  const settings = normalizeSettings(user.settings);
  if (!selfOrAdmin && settings.profileVisibility === 'private') {
    throw new ApiError(404, 'NOT_FOUND', 'Curator not found.');
  }
  if (!selfOrAdmin && settings.profileVisibility === 'followers') {
    const follows = req.user
      ? await Follow.exists({ follower: req.user._id, following: user._id })
      : null;
    if (!follows) return res.json({ items: [] });
  }

  const pubs = await Publication.find({
    owner: user._id,
    status: 'published',
    visibility: 'public',
  })
    .sort({ publishedAt: -1, updatedAt: -1 })
    .populate('owner', 'username');

  res.json({ items: pubs.map(serializeSummary) });
}

// GET /api/publications/:id
export async function getPublication(req, res) {
  const pub = await Publication.findById(req.params.id)
    .populate('owner', 'username isActive')
    .populate('exhibition');

  if (!pub) throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');

  const canEdit = isOwnerOrAdmin(req.user, pub);
  if (pub.owner?.isActive === false && !canEdit) {
    throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  }
  if (!canEdit && (pub.status !== 'published' || pub.visibility !== 'public')) {
    throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  }

  const response = {
    publication: {
      ...pub.toObject(),
      owner: pub.owner ? { _id: pub.owner._id, username: pub.owner.username } : null,
      exhibition: pub.exhibition
        ? { _id: pub.exhibition._id, title: pub.exhibition.title, roomTheme: pub.exhibition.roomTheme }
        : null,
      canEdit,
    },
  };

  if (canEdit && pub.exhibition) {
    const { artworks, comments } = await hydrateExhibitionSources(pub.exhibition);
    response.sourceArtworks = artworks;
    response.sourceComments = comments;
  }

  res.json(response);
}

// PATCH /api/publications/:id
export async function updatePublication(req, res) {
  const pub = await Publication.findById(req.params.id);
  if (!pub) throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  if (!isOwnerOrAdmin(req.user, pub)) {
    throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  }

  const body = req.body;
  const directFields = [
    'title',
    'subtitle',
    'issueNumber',
    'publicationDate',
    'editorName',
    'editorNote',
    'coverImageUrl',
    'coverImageUrlLarge',
    'coverItemKey',
    'template',
    'includedItemKeys',
    'pages',
    'visibility',
  ];

  for (const field of directFields) {
    if (body[field] !== undefined) pub[field] = body[field];
  }

  if (body.typography) {
    pub.typography = { ...plainSubdoc(pub.typography), ...body.typography };
  }
  if (body.palette) {
    pub.palette = { ...plainSubdoc(pub.palette), ...body.palette };
  }
  if (body.printSpec) {
    pub.printSpec = { ...plainSubdoc(pub.printSpec), ...body.printSpec };
  }

  if (body.status !== undefined && body.status !== pub.status) {
    pub.status = body.status;
    if (body.status === 'published' && !pub.publishedAt) {
      pub.publishedAt = new Date();
    }
  }

  await pub.save();
  res.json({ publication: pub.toObject() });
}

// DELETE /api/publications/:id
export async function deletePublication(req, res) {
  const pub = await Publication.findById(req.params.id);
  if (!pub) throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  if (!isOwnerOrAdmin(req.user, pub)) {
    throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  }
  await Publication.deleteOne({ _id: pub._id });
  res.status(204).end();
}

// POST /api/publications/:id/assist
export async function assistPublication(req, res) {
  const pub = await Publication.findById(req.params.id).populate('exhibition');
  if (!pub) throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  if (!isOwnerOrAdmin(req.user, pub)) {
    throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  }

  let artworks = [];
  let comments = [];
  if (pub.exhibition) {
    await pub.exhibition.populate('owner', 'username');
    const hydrated = await hydrateExhibitionSources(pub.exhibition, { withArtContext: true });
    const includedSet = new Set(pub.includedItemKeys || []);
    artworks =
      includedSet.size > 0
        ? hydrated.artworks.filter((a) => includedSet.has(a.itemKey))
        : hydrated.artworks;
    comments = hydrated.comments;
  }

  const result = generateGroundedEditorial({
    mode: req.body.mode,
    tone: req.body.tone,
    publication: pub,
    exhibition: pub.exhibition,
    artworks,
    comments,
    itemKey: req.body.itemKey,
  });

  res.json({ mode: req.body.mode, ...result });
}

// POST /api/publications/:id/recompose
// Re-fetches rich Met metadata + Wikipedia art-historical summaries and cleanly recomposes all pages.
export async function recomposePublication(req, res) {
  const pub = await Publication.findById(req.params.id).populate('exhibition');
  if (!pub) throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  if (!isOwnerOrAdmin(req.user, pub)) {
    throw new ApiError(404, 'NOT_FOUND', 'Publication not found.');
  }

  let artworks = [];
  let comments = [];
  if (pub.exhibition) {
    await pub.exhibition.populate('owner', 'username');
    const hydrated = await hydrateExhibitionSources(pub.exhibition, { withArtContext: true });
    const byKey = new Map(hydrated.artworks.map((a) => [a.itemKey, a]));
    const keys =
      Array.isArray(req.body?.includedItemKeys) && req.body.includedItemKeys.length > 0
        ? req.body.includedItemKeys
        : pub.includedItemKeys?.length > 0
          ? pub.includedItemKeys
          : hydrated.artworks.map((a) => a.itemKey);

    artworks = keys.map((k) => byKey.get(k)).filter(Boolean);
    comments = hydrated.comments;
    pub.includedItemKeys = artworks.map((a) => a.itemKey);
  }

  const nextTemplate = req.body?.template || pub.template;
  const { pages, coverWork } = composeInitialPages({
    title: pub.title,
    subtitle: pub.subtitle,
    issueNumber: pub.issueNumber,
    publicationDate: pub.publicationDate,
    editorName: pub.editorName || req.user.username,
    exhibition: pub.exhibition || { title: pub.title, description: pub.editorNote, roomTheme: 'warm' },
    artworks,
    comments,
    template: nextTemplate,
  });

  pub.template = nextTemplate;
  pub.pages = pages;
  if (coverWork && !pub.coverImageUrl) {
    pub.coverImageUrl = coverWork.imageUrl;
    pub.coverImageUrlLarge = coverWork.imageUrlLarge;
    pub.coverItemKey = coverWork.itemKey;
  }

  await pub.save();
  res.json({
    publication: pub.toObject(),
    sourceArtworks: artworks,
    sourceComments: comments,
  });
}
