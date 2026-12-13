// Reinhard color transfer in Lab color space.
// It moves the colors of the photo (mean and standard deviation) to look like the chosen Met painting.
// We use Lab because it separates lightness (L) from color (a, b), so the result looks more natural than in RGB.

// Lookup table sRGB (0-255) -> linear (0-1), so we don't call Math.pow for every pixel
const SRGB_TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i += 1) {
  const c = i / 255;
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

// D65 white point
const XN = 0.95047;
const YN = 1.0;
const ZN = 1.08883;

function f(t) {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

function fInv(t) {
  const t3 = t * t * t;
  return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
}

function linearToSrgb(c) {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return v * 255;
}

// Step 1: converts one pixel to Lab and writes [L, a, b] into out
export function rgbToLab(r, g, b, out) {
  const R = SRGB_TO_LINEAR[r];
  const G = SRGB_TO_LINEAR[g];
  const B = SRGB_TO_LINEAR[b];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / XN;
  const y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / YN;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / ZN;
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  out[0] = 116 * fy - 16;
  out[1] = 500 * (fx - fy);
  out[2] = 200 * (fy - fz);
  return out;
}

// Converts Lab back to sRGB (0-255) and writes it into out
export function labToRgb(L, a, b, out) {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const x = fInv(fx) * XN;
  const y = fInv(fy) * YN;
  const z = fInv(fz) * ZN;
  const R = x * 3.2406 + y * -1.5372 + z * -0.4986;
  const G = x * -0.9689 + y * 1.8758 + z * 0.0415;
  const B = x * 0.0557 + y * -0.204 + z * 1.057;
  out[0] = linearToSrgb(Math.max(0, R));
  out[1] = linearToSrgb(Math.max(0, G));
  out[2] = linearToSrgb(Math.max(0, B));
  return out;
}

// Step 2: mean and standard deviation of each Lab channel of an image
export function labStats(data) {
  const lab = [0, 0, 0];
  const sum = [0, 0, 0];
  const sumSq = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue; // skip fully transparent pixels
    rgbToLab(data[i], data[i + 1], data[i + 2], lab);
    for (let c = 0; c < 3; c += 1) {
      sum[c] += lab[c];
      sumSq[c] += lab[c] * lab[c];
    }
    n += 1;
  }
  if (n === 0) return { mean: [50, 0, 0], std: [1, 1, 1] };
  const mean = sum.map((s) => s / n);
  const std = sumSq.map((s, c) => Math.sqrt(Math.max(s / n - mean[c] ** 2, 1e-6)));
  return { mean, std };
}

/**
 * Step 3: Reinhard color transfer. It changes data in place.
 * For each channel: new = (x - photoMean) / photoStd * paintingStd + paintingMean
 * @param {Uint8ClampedArray} data  RGBA pixels
 * @param {{mean:number[], std:number[]}} target  Lab stats of the style painting
 * @param {number} strength  0 = no change, 1 = full transfer
 */
export function transferColors(data, target, strength = 1) {
  if (strength <= 0) return data;
  const source = labStats(data);
  // Limit the scale so the result doesn't get extreme
  const scale = source.std.map((s, c) => Math.min(Math.max(target.std[c] / s, 0.3), 3));
  const lab = [0, 0, 0];
  const rgb = [0, 0, 0];

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    rgbToLab(r, g, b, lab);
    for (let c = 0; c < 3; c += 1) {
      lab[c] = (lab[c] - source.mean[c]) * scale[c] + target.mean[c];
    }
    labToRgb(lab[0], lab[1], lab[2], rgb);
    // Mix old and new color by strength (Uint8ClampedArray keeps values in 0-255 by itself)
    data[i] = r + (rgb[0] - r) * strength;
    data[i + 1] = g + (rgb[1] - g) * strength;
    data[i + 2] = b + (rgb[2] - b) * strength;
  }
  return data;
}
