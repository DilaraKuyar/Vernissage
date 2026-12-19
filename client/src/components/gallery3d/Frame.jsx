// One framed artwork on its wall slot: loads the image as a texture and sizes the frame to its aspect ratio.
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { SRGBColorSpace } from 'three';
import FrameShell from './FrameShell.jsx';
import { resolveImageUrl } from './utils/artworkInfo.js';
import { MAX_ART_HEIGHT, MAX_ART_WIDTH } from '../../config/gallerySettings.js';

// Fits the image inside MAX_ART_WIDTH x MAX_ART_HEIGHT while keeping its aspect ratio.
function fitToBounds(image) {
  const aspect = (image?.width || 4) / (image?.height || 3);
  let width = MAX_ART_WIDTH;
  let height = width / aspect;
  if (height > MAX_ART_HEIGHT) {
    height = MAX_ART_HEIGHT;
    width = height * aspect;
  }
  return { width, height };
}

// artwork: ArtworkSummary from the API; slot: the matching entry from roomLayout.js.
// Suspends while the image loads and throws if it cannot be loaded (FrameErrorBoundary then shows
// MissingImageFrame in its place).
export default function Frame({
  artwork,
  slot,
  theme,
  highlighted,
  featured,
  reducedMotion,
  isNarrow,
}) {
  const url = resolveImageUrl(artwork.imageUrl);
  const texture = useTexture(url);
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());

  useEffect(() => {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(8, maxAnisotropy);
    texture.needsUpdate = true;
  }, [texture, maxAnisotropy]);

  // Free GPU texture memory and drei's texture cache when the image URL changes or the frame unmounts.
  useEffect(() => {
    return () => {
      texture.dispose();
      useTexture.clear(url);
    };
  }, [texture, url]);

  const { width, height } = useMemo(() => fitToBounds(texture.image), [texture]);

  return (
    <FrameShell
      artwork={artwork}
      slot={slot}
      theme={theme}
      highlighted={highlighted}
      featured={featured}
      reducedMotion={reducedMotion}
      isNarrow={isNarrow}
      width={width}
      height={height}
    >
      <mesh>
        <planeGeometry args={[width, height]} />
        {/* Without spotlights (narrow screens) the artwork glows a little with its own colors, so it is not
            dimmer and flatter than on a wide screen. The emissive map is always set (intensity 0 with
            spotlights), so switching between the two never needs a new shader. */}
        <meshStandardMaterial
          map={texture}
          roughness={0.85}
          emissive="#ffffff"
          emissiveMap={texture}
          emissiveIntensity={isNarrow ? theme.artworkGlowWithoutSpots : 0}
        />
      </mesh>
    </FrameShell>
  );
}
