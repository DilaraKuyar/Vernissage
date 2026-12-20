// Extracts dominant pigment tones from an artwork image and turns them into readable museum color
// names (e.g. "Cobalt Blue", "Ochre Gold", "Deep Umber") for color-blind and low-vision visitors.
import { apiAssetUrl } from '../api/collection.js';

const paletteCache = new Map();

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return { h, s, l };
}

// Maps an RGB color to an understandable, human-friendly pigment name.
export function namePigment(r, g, b) {
  const { h, s, l } = rgbToHsl(r, g, b);
  const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

  // Near-neutral / low-chroma tones (chroma stays accurate near white where HSL saturation inflates)
  if (l <= 0.14) return 'Charcoal Black';
  if (l >= 0.88 && chroma < 0.14) return 'Ivory White';
  if (chroma < 0.08 || s < 0.13) {
    if (l < 0.34) return 'Deep Slate';
    if (l < 0.62) return 'Warm Grey';
    return 'Pale Stone';
  }

  // Earthy dark browns / umbers
  if (l < 0.26 && h >= 12 && h <= 55) return 'Deep Umber';
  if (l > 0.72 && s < 0.45 && h >= 20 && h <= 58) return 'Warm Sand';

  if (h < 12 || h >= 345) {
    if (l < 0.35) return 'Burgundy Red';
    if (l > 0.65) return 'Soft Rose';
    return 'Crimson Red';
  }
  if (h < 30) {
    return l < 0.45 ? 'Burnt Sienna' : 'Terracotta';
  }
  if (h < 46) {
    return l < 0.45 ? 'Warm Bronze' : 'Ochre Gold';
  }
  if (h < 68) {
    return l < 0.45 ? 'Dark Olive' : 'Warm Yellow';
  }
  if (h < 105) {
    return l < 0.45 ? 'Olive Green' : 'Sage Green';
  }
  if (h < 160) {
    return l < 0.36 ? 'Forest Green' : 'Emerald Green';
  }
  if (h < 195) {
    return l < 0.42 ? 'Deep Teal' : 'Seafoam Teal';
  }
  if (h < 230) {
    if (l < 0.34) return 'Prussian Blue';
    if (l > 0.62) return 'Sky Blue';
    return 'Cobalt Blue';
  }
  if (h < 268) {
    return l < 0.38 ? 'Deep Indigo' : 'Ultramarine Blue';
  }
  if (h < 312) {
    return l < 0.42 ? 'Plum Violet' : 'Soft Lavender';
  }
  return l < 0.45 ? 'Mulberry' : 'Dusty Rose';
}

// Quantizes RGBA pixel data into up to `count` visually distinct dominant pigments.
export function extractPaletteFromPixels(rgbaData, count = 4) {
  if (!rgbaData || rgbaData.length < 4) return [];

  // 5-bit per channel bucket quantization (32x32x32 grid)
  const buckets = new Map();
  let totalPixels = 0;

  for (let i = 0; i < rgbaData.length; i += 4) {
    if (rgbaData[i + 3] < 24) continue;
    const r = rgbaData[i];
    const g = rgbaData[i + 1];
    const b = rgbaData[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let entry = buckets.get(key);
    if (!entry) {
      entry = { r: 0, g: 0, b: 0, n: 0 };
      buckets.set(key, entry);
    }
    entry.r += r;
    entry.g += g;
    entry.b += b;
    entry.n += 1;
    totalPixels += 1;
  }

  if (totalPixels === 0) return [];

  const sorted = Array.from(buckets.values())
    .map((entry) => {
      const r = entry.r / entry.n;
      const g = entry.g / entry.n;
      const b = entry.b / entry.n;
      return { r, g, b, n: entry.n, name: namePigment(r, g, b) };
    })
    .sort((a, b) => b.n - a.n);

  const picked = [];
  for (const candidate of sorted) {
    if (picked.length >= count) break;
    const tooClose = picked.some((existing) => {
      if (existing.name === candidate.name) return true;
      const dr = existing.r - candidate.r;
      const dg = existing.g - candidate.g;
      const db = existing.b - candidate.b;
      return Math.sqrt(dr * dr + dg * dg + db * db) < 42;
    });
    if (!tooClose) picked.push(candidate);
  }

  return picked.map((p) => ({
    name: p.name,
    hex: rgbToHex(p.r, p.g, p.b),
    share: Math.max(1, Math.round((p.n / totalPixels) * 100)),
  }));
}

// Loads a CORS-safe artwork image onto a small canvas and returns its dominant named pigments.
export function extractArtworkPalette(imageUrl, count = 4) {
  if (!imageUrl || typeof Image === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve([]);
  }
  const src = apiAssetUrl(imageUrl);
  const cacheKey = `${src}|${count}`;
  if (paletteCache.has(cacheKey)) return Promise.resolve(paletteCache.get(cacheKey));

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve([]);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const palette = extractPaletteFromPixels(data, count);
        paletteCache.set(cacheKey, palette);
        resolve(palette);
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => resolve([]);
    img.src = src;
  });
}
