// Editorial Publishing Studio controller (/api/publications):
// Create a magazine/catalogue from an existing exhibition, save drafts, publish publicly or privately,
// load full hydrated source artworks & comments, and run the grounded editorial assistant.
import { Comment } from '../models/Comment.js';
import { Exhibition, itemKeyOf } from '../models/Exhibition.js';
import { Follow } from '../models/Follow.js';
import { Publication } from '../models/Publication.js';
import { User, normalizeSettings } from '../models/User.js';
import { UserArtwork, userArtworkImageUrl } from '../models/UserArtwork.js';
import { generateGroundedEditorial } from '../services/editorialAssistant.js';
import { getObjects } from '../services/metService.js';
import { ApiError } from '../utils/ApiError.js';

const TEMPLATE_DEFAULTS = {
  'luxury-editorial': {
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

// Loads rich artwork metadata (including medium, culture, department, large image URL) + visitor comments
async function hydrateExhibitionSources(exhibition) {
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
  const metDocs =
    metIds.length || styleIds.length ? await getObjects([...metIds, ...styleIds]) : [];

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
        date: a.date || '',
        medium: a.medium || '',
        culture: a.culture || '',
        department: a.department || '',
        wallText: item.wallText || '',
        imageUrl: `/api/collection/image/${a.metObjectId}?size=small`,
        imageUrlLarge: `/api/collection/image/${a.metObjectId}?size=large`,
      });
    } else {
      const u = userById.get(item.userArtworkId.toString());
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
        date: '',
        medium: style ? `Digital oil study inspired by ${style.title}` : 'PhotoStudio work',
        culture: '',
        department: 'Vernissage Studio',
        styleTitle: style?.title || null,
        wallText: item.wallText || '',
        imageUrl: url,
        imageUrlLarge: url,
      });
    }
  }

  const formattedComments = comments.map((c) => ({
    _id: c._id,
    text: c.text,
    author: { username: c.author?.username || 'Visitor' },
    createdAt: c.createdAt,
  }));

  return { artworks, comments: formattedComments };
}

function artworkMetaPayload(a) {
  return {
    itemKey: a.itemKey,
    title: a.title,
    artist: a.artist,
    date: a.date,
    medium: a.medium,
    culture: a.culture,
    department: a.department,
    wallText: a.wallText,
  };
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
    kicker: `${issueNumber} · ${publicationDate}`,
    heading: title,
    subheading: subtitle || `Curated by ${editorName}`,
    body: '',
    quote: '',
    quoteAuthor: editorName,
    imageUrl: coverWork?.imageUrl || '',
    imageUrlLarge: coverWork?.imageUrlLarge || '',
    artworkMeta: coverWork ? artworkMetaPayload(coverWork) : null,
    styleOverrides: {},
  });

  // Table of Contents
  const tocLines = [
    '01 · Editor’s Foreword',
    ...artworks.map((a, idx) => `${String(idx + 2).padStart(2, '0')} · Plate ${romanNumeral(idx + 1)} — ${a.title}`),
    ...(comments.length > 0 ? [`${String(artworks.length + 2).padStart(2, '0')} · Visitor Voices`] : []),
  ];
  pages.push({
    id: 'page-toc',
    type: 'toc',
    layout: 'editorial-columns',
    kicker: 'Contents',
    heading: 'In This Edition',
    subheading: `${artworks.length} Selected Plates`,
    body: tocLines.join('\n'),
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
    heading: foreword.heading,
    subheading: `By ${editorName}`,
    body: foreword.draft,
    quote: exhibition.description ? exhibition.description.slice(0, 180) : '',
    quoteAuthor: editorName,
    styleOverrides: {},
  });

  // Dynamic plate sequence: alternates asymmetric spreads, full-bleed plates, and diptych pairs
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
      pages.push({
        id: `page-diptych-${plateNum}`,
        type: 'diptych',
        layout: 'split-50',
        kicker: `Plates ${romanNumeral(plateNum)} & ${romanNumeral(plateNum + 1)}`,
        heading: `${work.title} / ${next.title}`,
        subheading: [work.artist, next.artist].filter(Boolean).join(' · '),
        body: [
          work.medium && `${work.title}: ${work.medium}${work.date ? ` (${work.date})` : ''}.`,
          next.medium && `${next.title}: ${next.medium}${next.date ? ` (${next.date})` : ''}.`,
        ]
          .filter(Boolean)
          .join('\n\n'),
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
    });

    const isFullPlate = plateNum % 3 === 0 && !work.wallText;
    pages.push({
      id: `page-plate-${plateNum}`,
      type: isFullPlate ? 'plate-full' : 'plate-editorial',
      layout: isFullPlate
        ? 'full-bleed'
        : plateNum % 2 === 1
          ? 'asymmetric-left'
          : 'asymmetric-right',
      kicker: `Plate ${romanNumeral(plateNum)}`,
      heading: work.title,
      subheading: [work.artist, work.date].filter(Boolean).join(' · '),
      body: essay.draft,
      quote: work.wallText || '',
      quoteAuthor: work.wallText ? editorName : '',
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
      body: formatted,
      quote: comments[0].text.trim(),
      quoteAuthor: comments[0].author.username,
      styleOverrides: {},
    });
  }

  // Colophon
  pages.push({
    id: 'page-colophon',
    type: 'colophon',
    layout: 'centered-plate',
    kicker: 'Colophon',
    heading: title,
    subheading: `${issueNumber} · ${publicationDate}`,
    body: `Edited and curated by ${editorName} on Vernissage Editorial Publishing Studio.\n\nMuseum artworks courtesy of The Metropolitan Museum of Art Open Access Collection. All wall notes and essays remain the work of the curator.`,
    quote: '',
    quoteAuthor: '',
    styleOverrides: {},
  });

  return { pages, coverWork };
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

  if (exhibition.owner._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'FORBIDDEN', 'You can only create publications from your own exhibitions.');
  }

  const { artworks, comments } = await hydrateExhibitionSources(exhibition);
  const existingCount = await Publication.countDocuments({ owner: req.user._id });
  const presets = TEMPLATE_DEFAULTS[template] || TEMPLATE_DEFAULTS['luxury-editorial'];

  const pubTitle = customTitle || exhibition.title;
  const pubSubtitle =
    subtitle ||
    (exhibition.description ? exhibition.description.slice(0, 140) : 'An Exhibition Monograph');
  const pubIssue = issueNumber || `Issue No. ${String(existingCount + 1).padStart(2, '0')}`;
  const pubDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const editorName = req.user.username;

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
      owner: { _id: pub.owner._id, username: pub.owner.username },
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
    pub.typography = { ...pub.typography.toObject(), ...body.typography };
  }
  if (body.palette) {
    pub.palette = { ...pub.palette.toObject(), ...body.palette };
  }
  if (body.printSpec) {
    pub.printSpec = { ...pub.printSpec.toObject(), ...body.printSpec };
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
    const hydrated = await hydrateExhibitionSources(pub.exhibition);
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
