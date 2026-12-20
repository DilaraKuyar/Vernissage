// Curatorial movement presets and automated 4-wall room arrangement algorithms for the exhibition editor.
// Everything runs client-side on existing artwork metadata (date, artist, department, culture) and
// optional browser canvas color sampling; the curator can always drag/swap artworks afterwards.
import { apiAssetUrl } from '../api/collection.js';
import { artworkKey, placedItems } from './editorState.js';

// Authentic art-history movements mapped to Met Collection queries, departments, and room moods.
export const MOVEMENTS = [
  {
    id: 'renaissance',
    label: 'Renaissance',
    era: '1400–1600',
    query: 'renaissance',
    departmentId: 11,
    roomTheme: 'warm',
    recommendedStrategy: 'chronological',
    note: 'Warm limestone walls echo Florentine and Venetian galleries. Arrange works chronologically to trace the evolution of perspective and portraiture.',
  },
  {
    id: 'baroque',
    label: 'Baroque & Dutch Golden Age',
    era: '1600–1750',
    query: 'rembrandt',
    departmentId: 11,
    roomTheme: 'dark',
    recommendedStrategy: 'focal',
    note: 'Dramatic chiaroscuro and candlelit scenes gain depth against dark walls. Anchor the entrance-facing South wall with your most arresting centerpiece.',
  },
  {
    id: 'impressionism',
    label: 'Impressionism',
    era: '1860–1910',
    query: 'monet',
    departmentId: 11,
    roomTheme: 'white',
    recommendedStrategy: 'color',
    note: 'Bright gallery walls let plein-air blues, ochres, and brushwork breathe. Sorting by color harmony creates a natural daylight progression around the room.',
  },
  {
    id: 'ukiyoe',
    label: 'Asian Art & Ukiyo-e',
    era: 'Edo – Meiji',
    query: 'hokusai',
    departmentId: 6,
    roomTheme: 'warm',
    recommendedStrategy: 'color',
    note: 'Warm neutral walls complement mineral pigments and woodblock inks. Group landscapes and indigo tones across neighboring walls for a calm rhythm.',
  },
  {
    id: 'classical',
    label: 'Classical Antiquity',
    era: 'Greek & Roman',
    query: 'marble',
    departmentId: 13,
    roomTheme: 'white',
    recommendedStrategy: 'grouped',
    note: 'Crisp daylight walls bring out sculptural contours and relief detail. Balance focal works along the longer North and South walls.',
  },
  {
    id: 'romanticism',
    label: 'Romantic Landscapes',
    era: '1780–1870',
    query: 'landscape',
    departmentId: 11,
    roomTheme: 'warm',
    recommendedStrategy: 'focal',
    note: 'Place sweeping horizons on the broad North and South walls and quieter atmospheric studies on the East and West alcoves.',
  },
];

export const LAYOUT_STRATEGIES = [
  {
    id: 'focal',
    label: 'Centerpiece',
    description: 'Anchors your cover work directly facing the entrance and balances the four walls.',
  },
  {
    id: 'chronological',
    label: 'Chronological',
    description: 'Walks clockwise from oldest to newest using each work’s date.',
  },
  {
    id: 'color',
    label: 'Color harmony',
    description: 'Creates a smooth warm-to-cool palette transition around the room.',
  },
  {
    id: 'grouped',
    label: 'By theme & artist',
    description: 'Clusters matching artists, cultures, or PhotoStudio pieces on shared walls.',
  },
];

// Priority order for balanced visual weight across the 4 walls:
// South center (7, 8 — first seen on entry), North center (1, 2 — opposite main wall),
// East & West centers (4, 10, 5, 11), then South & North outer wings (6, 9, 0, 3).
const BALANCED_PRIORITY = [7, 1, 4, 10, 8, 2, 5, 11, 6, 9, 0, 3];

export function selectBalancedSlots(count) {
  return BALANCED_PRIORITY.slice(0, Math.max(0, Math.min(12, count)));
}

// Extracts an approximate numeric year from Met objectDate strings (negative for BCE/B.C.).
// Examples: "1889" -> 1889, "ca. 1662" -> 1662, "16th century" -> 1550, "5th century BCE" -> -450.
export function parseArtworkYear(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const text = dateStr.trim();
  if (!text) return null;
  const isBce = /\b(b\.?\s*c\.?\s*e?\.?)\b/i.test(text);

  // Explicit 3- or 4-digit year first (e.g. "ca. 1665", "1874–75", "450 BCE")
  const yearMatch = text.match(/\b(\d{3,4})\b/);
  if (yearMatch) {
    const yr = Number(yearMatch[1]);
    return isBce ? -yr : yr;
  }

  // Century phrasing (e.g. "17th century", "5th century B.C.")
  const centuryMatch = text.match(/\b(\d{1,2})(?:st|nd|rd|th)\s*century\b/i);
  if (centuryMatch) {
    const c = Number(centuryMatch[1]);
    return isBce ? -(c * 100 - 50) : (c - 1) * 100 + 50;
  }

  return null;
}

function formatYear(year) {
  return year < 0 ? `${Math.abs(year)} BCE` : String(year);
}

// Converts an average RGB sample to HSL so color harmony can sort neutrals & hues smoothly.
function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const lum = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { hue: 0, sat: 0, lum };
  const sat = lum > 0.5 ? d / (2 - max - min) : d / (max + min);
  let hue;
  if (max === rn) hue = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) hue = ((bn - rn) / d + 2) * 60;
  else hue = ((rn - gn) / d + 4) * 60;
  return { hue, sat, lum };
}

// Samples an artwork's average color in the browser via our CORS-safe proxy URL.
// Returns { hue, sat, lum } or null if image sampling isn't available.
export function sampleArtworkColor(imageUrl) {
  if (!imageUrl || typeof Image === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  const src = apiAssetUrl(imageUrl);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 16) continue;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n += 1;
        }
        resolve(n > 0 ? rgbToHsl(r / n, g / n, b / n) : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Measures dominant colors for all placed items in parallel (gracefully ignoring failures).
export async function measureItemsColors(items) {
  const list = placedItems(items);
  const entries = await Promise.all(
    list.map(async ({ artwork }) => [
      artworkKey(artwork),
      await sampleArtworkColor(artwork.imageUrl),
    ])
  );
  return Object.fromEntries(entries.filter(([, color]) => color !== null));
}

function buildMap(orderedEntries, targetSlots) {
  const next = {};
  orderedEntries.forEach((entry, index) => {
    const slot = targetSlots[index];
    next[slot] = { artwork: entry.artwork, wallText: entry.wallText };
  });
  return next;
}

// Pure layout engine: returns { items, summary } while preserving every artwork's wallText.
export function suggestRoomLayout(
  items,
  strategy = 'focal',
  { coverMetObjectId = null, colorsByKey = {} } = {}
) {
  const list = placedItems(items);
  if (list.length < 2) {
    return { items, summary: 'Add at least 2 artworks to arrange the room.' };
  }

  const balanced = selectBalancedSlots(list.length);
  const clockwiseSlots = [...balanced].sort((a, b) => a - b);

  if (strategy === 'chronological') {
    const dated = list.map((entry) => ({
      entry,
      year: parseArtworkYear(entry.artwork.date),
    }));
    dated.sort((a, b) => {
      if (a.year !== null && b.year !== null) return a.year - b.year;
      if (a.year !== null) return -1;
      if (b.year !== null) return 1;
      return (a.entry.artwork.title || '').localeCompare(b.entry.artwork.title || '');
    });
    const years = dated.map((d) => d.year).filter((y) => y !== null);
    const span =
      years.length >= 2
        ? ` from ${formatYear(years[0])} to ${formatYear(years[years.length - 1])}`
        : years.length === 1
          ? ` anchored at ${formatYear(years[0])}`
          : '';
    return {
      items: buildMap(
        dated.map((d) => d.entry),
        clockwiseSlots
      ),
      summary: `Arranged ${list.length} works clockwise${span} — drag any piece to adjust.`,
    };
  }

  if (strategy === 'color') {
    const scored = list.map((entry) => {
      const c = colorsByKey[artworkKey(entry.artwork)];
      // Neutrals/monochromes lead smoothly by lightness, followed by warm -> cool hues
      const score = !c
        ? 1000
        : c.sat < 0.12
          ? -100 + c.lum * 50
          : (c.hue + 20) % 360;
      return { entry, score, hasColor: Boolean(c) };
    });
    scored.sort((a, b) => a.score - b.score);
    const measured = scored.filter((s) => s.hasColor).length;
    return {
      items: buildMap(
        scored.map((s) => s.entry),
        clockwiseSlots
      ),
      summary:
        measured > 0
          ? `Arranged ${list.length} works in a smooth warm-to-cool color flow around the room.`
          : `Balanced ${list.length} works evenly across the walls — drag any piece to fine-tune.`,
    };
  }

  if (strategy === 'grouped') {
    const groupKey = (artwork) => {
      if (artwork.source === 'user') return 'zz:studio';
      const dept = (artwork.department || '').trim().toLowerCase();
      const culture = (artwork.culture || '').trim().toLowerCase();
      const artist = (artwork.artist || '').trim().toLowerCase();
      return `${dept || 'general'}|${culture || artist || 'other'}|${artist}`;
    };
    const grouped = [...list].sort((a, b) =>
      groupKey(a.artwork).localeCompare(groupKey(b.artwork))
    );
    return {
      items: buildMap(grouped, clockwiseSlots),
      summary: `Grouped ${list.length} works by department, artist, and studio pieces along neighboring walls.`,
    };
  }

  // Default: 'focal' — places the chosen cover (or first work) directly facing the entrance (slot 7),
  // balances the rest symmetrically across all four walls.
  const ordered = [...list];
  const focalIndex =
    coverMetObjectId !== null
      ? ordered.findIndex(
          (item) => item.artwork.source === 'met' && item.artwork.metObjectId === coverMetObjectId
        )
      : 0;
  if (focalIndex > 0) {
    const [focal] = ordered.splice(focalIndex, 1);
    ordered.unshift(focal);
  }
  const focalTitle = ordered[0].artwork.title || 'your centerpiece';
  return {
    items: buildMap(ordered, balanced),
    summary: `Anchored “${focalTitle}” facing the entrance (Place 8) and balanced the remaining works across the room.`,
  };
}
