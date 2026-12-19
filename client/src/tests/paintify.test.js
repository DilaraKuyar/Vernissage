// Unit tests for PhotoStudio pure image algorithms: Reinhard Lab color transfer and Kuwahara filter.
import { describe, expect, it } from 'vitest';
import { labStats, labToRgb, rgbToLab, transferColors } from '../utils/paintify/colorTransfer.js';
import { addCanvasGrain, kuwahara, paintStrokes } from '../utils/paintify/kuwahara.js';

function makeSolidImage(width, height, [r, g, b, a = 255]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
  return data;
}

describe('colorTransfer', () => {
  it('round-trips RGB -> Lab -> RGB accurately', () => {
    const samples = [
      [0, 0, 0],
      [255, 255, 255],
      [180, 90, 40],
      [45, 130, 210],
    ];
    for (const [r, g, b] of samples) {
      const lab = rgbToLab(r, g, b, [0, 0, 0]);
      const rgb = labToRgb(lab[0], lab[1], lab[2], [0, 0, 0]);
      expect(Math.abs(rgb[0] - r)).toBeLessThan(1.5);
      expect(Math.abs(rgb[1] - g)).toBeLessThan(1.5);
      expect(Math.abs(rgb[2] - b)).toBeLessThan(1.5);
    }
  });

  it('ignores transparent pixels in labStats and falls back when all transparent', () => {
    const empty = makeSolidImage(2, 2, [200, 100, 50, 0]);
    expect(labStats(empty)).toEqual({ mean: [50, 0, 0], std: [1, 1, 1] });
  });

  it('leaves data unchanged when strength is 0 and shifts palette toward target when strength is 1', () => {
    const cool = makeSolidImage(4, 4, [30, 60, 180]);
    const copy = new Uint8ClampedArray(cool);
    const warmTarget = labStats(makeSolidImage(4, 4, [210, 140, 50]));

    transferColors(copy, warmTarget, 0);
    expect(Array.from(copy)).toEqual(Array.from(cool));

    transferColors(copy, warmTarget, 1);
    // Warm shift increases red and lowers blue relative to the original cool pixels
    expect(copy[0]).toBeGreaterThan(cool[0]);
    expect(copy[2]).toBeLessThan(cool[2]);
  });
});

describe('kuwahara and canvas grain', () => {
  it('does not mutate input and preserves alpha and flat colors', () => {
    const solid = makeSolidImage(6, 6, [120, 80, 40, 200]);
    const snapshot = Array.from(solid);
    const out = kuwahara(solid, 6, 6, 2);

    expect(Array.from(solid)).toEqual(snapshot);
    expect(out.length).toBe(solid.length);
    for (let i = 0; i < out.length; i += 4) {
      expect(out[i]).toBe(120);
      expect(out[i + 1]).toBe(80);
      expect(out[i + 2]).toBe(40);
      expect(out[i + 3]).toBe(200);
    }
  });

  it('returns an exact copy when radius < 1', () => {
    const pixels = new Uint8ClampedArray([10, 20, 30, 255, 200, 150, 100, 255]);
    const out = kuwahara(pixels, 2, 1, 0);
    expect(Array.from(out)).toEqual(Array.from(pixels));
    expect(out).not.toBe(pixels);
  });

  it('applies deterministic canvas grain and respects amount = 0', () => {
    const a = makeSolidImage(8, 8, [128, 128, 128]);
    const unchanged = addCanvasGrain(new Uint8ClampedArray(a), 8, 8, 0, 1);
    expect(Array.from(unchanged)).toEqual(Array.from(a));

    const run1 = addCanvasGrain(new Uint8ClampedArray(a), 8, 8, 0.5, 1);
    const run2 = addCanvasGrain(new Uint8ClampedArray(a), 8, 8, 0.5, 1);
    expect(Array.from(run1)).toEqual(Array.from(run2));
    expect(Array.from(run1)).not.toEqual(Array.from(a));
  });

  it('supports both full-size and scaled preview in paintStrokes', () => {
    const img = makeSolidImage(8, 8, [100, 120, 140]);
    const full = paintStrokes(img, 8, 8, { brushSize: 3, grain: 0.2 }, 1);
    const preview = paintStrokes(img, 8, 8, { brushSize: 3, grain: 0.2 }, 0.5);
    expect(full.length).toBe(img.length);
    expect(preview.length).toBe(img.length);
  });
});
