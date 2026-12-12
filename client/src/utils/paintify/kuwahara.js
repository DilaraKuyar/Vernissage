// Kuwahara filter (oil painting effect) and canvas grain.
// For every pixel we look at 4 squares around it (top-left, top-right, bottom-left, bottom-right)
// and take the average color of the square with the smallest variance.
// So edges stay sharp and flat areas look like brush strokes.
// To make it fast we use integral images (summed-area tables): the sum of any square takes O(1).

function buildIntegrals(data, width, height) {
  const W = width + 1;
  const size = W * (height + 1);
  const sumR = new Float64Array(size);
  const sumG = new Float64Array(size);
  const sumB = new Float64Array(size);
  const sumL = new Float64Array(size);
  const sumL2 = new Float64Array(size);

  for (let y = 0; y < height; y += 1) {
    let rowR = 0;
    let rowG = 0;
    let rowB = 0;
    let rowL = 0;
    let rowL2 = 0;
    for (let x = 0; x < width; x += 1) {
      const p = (y * width + x) * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      rowR += r;
      rowG += g;
      rowB += b;
      rowL += l;
      rowL2 += l * l;
      const i = (y + 1) * W + (x + 1);
      const above = y * W + (x + 1);
      sumR[i] = sumR[above] + rowR;
      sumG[i] = sumG[above] + rowG;
      sumB[i] = sumB[above] + rowB;
      sumL[i] = sumL[above] + rowL;
      sumL2[i] = sumL2[above] + rowL2;
    }
  }
  return { W, sumR, sumG, sumB, sumL, sumL2 };
}

/**
 * @param {Uint8ClampedArray} data  RGBA pixels (not changed)
 * @param {number} width
 * @param {number} height
 * @param {number} radius  brush size in pixels (2-6)
 * @returns {Uint8ClampedArray} Yeni RGBA verisi
 */
export function kuwahara(data, width, height, radius = 4) {
  const out = new Uint8ClampedArray(data.length);
  if (radius < 1) {
    out.set(data);
    return out;
  }
  const { W, sumR, sumG, sumB, sumL, sumL2 } = buildIntegrals(data, width, height);

  // Sum of the rectangle from [x0, y0] to [x1, y1] (both included)
  const rect = (arr, x0, y0, x1, y1) =>
    arr[(y1 + 1) * W + (x1 + 1)] -
    arr[y0 * W + (x1 + 1)] -
    arr[(y1 + 1) * W + x0] +
    arr[y0 * W + x0];

  const maxX = width - 1;
  const maxY = height - 1;

  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(maxY, y + radius);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - radius);
      const right = Math.min(maxX, x + radius);

      // Check the 4 squares (q = 0..3) without making arrays, so it stays fast
      let bx0 = 0;
      let by0 = 0;
      let bx1 = 0;
      let by1 = 0;
      let bestVar = Infinity;
      for (let q = 0; q < 4; q += 1) {
        const x0 = q & 1 ? x : left;
        const x1 = q & 1 ? right : x;
        const y0 = q & 2 ? y : top;
        const y1 = q & 2 ? bottom : y;
        const n = (x1 - x0 + 1) * (y1 - y0 + 1);
        const mean = rect(sumL, x0, y0, x1, y1) / n;
        const variance = rect(sumL2, x0, y0, x1, y1) / n - mean * mean;
        if (variance < bestVar) {
          bestVar = variance;
          bx0 = x0;
          by0 = y0;
          bx1 = x1;
          by1 = y1;
        }
      }

      const n = (bx1 - bx0 + 1) * (by1 - by0 + 1);
      const p = (y * width + x) * 4;
      out[p] = rect(sumR, bx0, by0, bx1, by1) / n;
      out[p + 1] = rect(sumG, bx0, by0, bx1, by1) / n;
      out[p + 2] = rect(sumB, bx0, by0, bx1, by1) / n;
      out[p + 3] = data[p + 3];
    }
  }
  return out;
}

/**
 * Light canvas texture (grain). It changes data in place.
 * We use a fixed seed, so the same settings always give the same result.
 * @param {number} amount 0-1
 */
export function addCanvasGrain(data, width, height, amount = 0.3) {
  if (amount <= 0) return data;
  let seed = 1337;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const strength = amount * 28;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // Canvas weave: thin horizontal and vertical lines + random grain
      const weave = (Math.sin(x * 1.7) + Math.sin(y * 1.7)) * 0.25;
      const noise = (random() - 0.5 + weave) * strength;
      const p = (y * width + x) * 4;
      data[p] += noise;
      data[p + 1] += noise;
      data[p + 2] += noise;
    }
  }
  return data;
}
