// Draws a light, neutral wood-plank texture on a canvas; the theme floor color tints it (no texture file needed).
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

const SIZE = 1024; // canvas pixels
const PLANK_ROWS = 10; // planks across one texture tile
export const WOOD_TILE_METERS = 2; // one texture tile covers 2 m x 2 m of floor

// Deterministic pseudo-random numbers so the floor looks the same on every load.
function createRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

export function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const random = createRandom(42);
  const rowHeight = SIZE / PLANK_ROWS;

  for (let row = 0; row < PLANK_ROWS; row++) {
    let x = -random() * SIZE * 0.5;
    while (x < SIZE) {
      const length = SIZE * (0.35 + random() * 0.45);
      const shade = 205 + Math.floor(random() * 45);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
      ctx.fillRect(x, row * rowHeight, length, rowHeight);

      // Fine grain lines along the plank.
      ctx.strokeStyle = 'rgba(90, 60, 30, 0.08)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 7; g++) {
        const y = row * rowHeight + random() * rowHeight;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + length * 0.3, y + 3, x + length * 0.6, y - 3, x + length, y);
        ctx.stroke();
      }

      // Seam between planks.
      ctx.fillStyle = 'rgba(40, 25, 10, 0.35)';
      ctx.fillRect(x, row * rowHeight, 2, rowHeight);
      x += length;
    }
    ctx.fillStyle = 'rgba(40, 25, 10, 0.4)';
    ctx.fillRect(0, row * rowHeight, SIZE, 2);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
