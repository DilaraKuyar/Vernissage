// Web Worker that turns a photo into a painting.
// The heavy work runs here so the page does not freeze.
import { labStats, transferColors } from './colorTransfer.js';
import { addCanvasGrain, kuwahara } from './kuwahara.js';

// Cache so we don't calculate the same style painting's stats every time
const styleStatsCache = new Map();

function getStyleStats(style) {
  if (!style) return null;
  if (styleStatsCache.has(style.key)) return styleStatsCache.get(style.key);
  const stats = labStats(new Uint8ClampedArray(style.buffer));
  styleStatsCache.set(style.key, stats);
  return stats;
}

self.onmessage = (event) => {
  const { id, width, height, buffer, style, options = {} } = event.data;
  try {
    const { colorStrength = 0.8, brushSize = 4, grain = 0.3 } = options;
    let pixels = new Uint8ClampedArray(buffer);

    const stats = getStyleStats(style);
    if (stats) transferColors(pixels, stats, colorStrength);

    pixels = kuwahara(pixels, width, height, Math.round(brushSize));
    addCanvasGrain(pixels, width, height, grain);

    self.postMessage({ id, width, height, buffer: pixels.buffer }, [pixels.buffer]);
  } catch (err) {
    self.postMessage({ id, error: err?.message || 'Processing failed' });
  }
};
