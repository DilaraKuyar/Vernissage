// Fine gold sparkles drifting slowly in four bands around a frame's edges (drei Sparkles), never over the picture.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { Color } from 'three';
import {
  FEATURED_SPARKLE_COLOR,
  FEATURED_SPARKLE_SPEED,
  FEATURED_SPARKLES_PER_METER,
  FEATURED_SPARKLES_PER_METER_NARROW,
} from '../../config/gallerySettings.js';

// Sparkles drift about ±0.2 m around their start point, so each band starts a little outside the frame.
const BAND_GAP = 0.12; // meters between the frame's outer edge and its band
const BAND_WIDTH = 0.3; // meters
const BAND_DEPTH = 0.15; // meters, measured out from the wall
const BAND_Z = 0.2; // band center in front of the frame's slot position

function randomArray(count, min, max) {
  return Float32Array.from({ length: count }, () => min + Math.random() * (max - min));
}

// One drei Sparkles box; strength (a ref, 0..1) scales every sparkle's opacity so the band fades with the halo.
// Every per-sparkle array is ours and sized from count: drei keeps the arrays it builds itself (noise, color, a
// plain-number speed) when only count changes, and a too-short array makes the GPU reject the draw call.
function SparkleBand({ position, scale, count, strength, still }) {
  const ref = useRef(null);
  const sizes = useMemo(() => randomArray(count, 1.6, 4), [count]);
  const speeds = useMemo(
    () => randomArray(count, FEATURED_SPARKLE_SPEED * 0.7, FEATURED_SPARKLE_SPEED * 1.3),
    [count]
  );
  const noStill = useMemo(() => new Float32Array(count), [count]); // speed 0: the sparkles stay put
  const noise = useMemo(() => new Float32Array(count * 3).fill(1), [count]); // drei's default noise
  const colors = useMemo(() => {
    const { r, g, b } = new Color(FEATURED_SPARKLE_COLOR);
    return Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]);
  }, [count]);
  const baseOpacity = useMemo(() => randomArray(count, 0.45, 1), [count]);
  const opacity = useMemo(() => new Float32Array(count), [count]);
  const shownStrength = useRef(-1);

  useFrame(() => {
    const attribute = ref.current?.geometry.attributes.opacity;
    if (!attribute || Math.abs(strength.current - shownStrength.current) < 0.005) return;
    shownStrength.current = strength.current;
    for (let i = 0; i < count; i += 1) opacity[i] = baseOpacity[i] * strength.current;
    attribute.needsUpdate = true;
  });

  return (
    <Sparkles
      ref={ref}
      position={position}
      scale={scale}
      count={count}
      size={sizes}
      speed={still ? noStill : speeds}
      opacity={opacity}
      noise={noise}
      color={colors}
      raycast={() => null}
    />
  );
}

// outerWidth/outerHeight: the frame's outer size in meters; strength: ref with the highlight's fade (0..1);
// compact: narrow screen (fewer sparkles); still: reduced motion (the sparkles stay where they are).
export default function FrameSparkles({ outerWidth, outerHeight, strength, compact, still }) {
  const perMeter = compact ? FEATURED_SPARKLES_PER_METER_NARROW : FEATURED_SPARKLES_PER_METER;
  const reach = BAND_GAP + BAND_WIDTH / 2; // band center distance from the frame's outer edge
  const rowLength = outerWidth + (BAND_GAP + BAND_WIDTH) * 2; // top and bottom bands also cover the corners
  const bands = [
    { position: [0, outerHeight / 2 + reach, BAND_Z], scale: [rowLength, BAND_WIDTH, BAND_DEPTH] },
    { position: [0, -outerHeight / 2 - reach, BAND_Z], scale: [rowLength, BAND_WIDTH, BAND_DEPTH] },
    {
      position: [-outerWidth / 2 - reach, 0, BAND_Z],
      scale: [BAND_WIDTH, outerHeight, BAND_DEPTH],
    },
    { position: [outerWidth / 2 + reach, 0, BAND_Z], scale: [BAND_WIDTH, outerHeight, BAND_DEPTH] },
  ];

  // The count changes when the screen crosses the narrow breakpoint. Keying by it rebuilds the band from scratch,
  // so no buffer from the old count is ever drawn with the new one.
  return bands.map((band, i) => {
    const count = Math.max(2, Math.round(Math.max(band.scale[0], band.scale[1]) * perMeter));
    return (
      <SparkleBand
        key={`${i}-${count}`}
        position={band.position}
        scale={band.scale}
        count={count}
        strength={strength}
        still={still}
      />
    );
  });
}
