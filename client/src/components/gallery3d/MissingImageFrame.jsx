// Stand-in for an artwork whose image could not be loaded: same frame and wall label, a plain light canvas
// reading "Image unavailable", so focus and the guided tour still have something to show.
import { Suspense } from 'react';
import { Text } from '@react-three/drei';
import FrameShell from './FrameShell.jsx';
import { MAX_ART_HEIGHT, MAX_ART_WIDTH, TITLE_FONT_URL } from '../../config/gallerySettings.js';

// A 4:3 picture area, the size Frame gives an image whose dimensions are unknown.
const WIDTH = Math.min(MAX_ART_WIDTH, (MAX_ART_HEIGHT * 4) / 3);
const HEIGHT = (WIDTH * 3) / 4;
const CANVAS_COLOR = '#ebe3d3';
const TEXT_COLOR = '#5b5148';

export default function MissingImageFrame({
  artwork,
  slot,
  theme,
  highlighted,
  featured,
  reducedMotion,
  isNarrow,
}) {
  return (
    <FrameShell
      artwork={artwork}
      slot={slot}
      theme={theme}
      highlighted={highlighted}
      featured={featured}
      reducedMotion={reducedMotion}
      isNarrow={isNarrow}
      width={WIDTH}
      height={HEIGHT}
    >
      <mesh>
        <planeGeometry args={[WIDTH, HEIGHT]} />
        <meshStandardMaterial color={CANVAS_COLOR} roughness={0.95} />
      </mesh>
      {/* drei Text suspends while its font loads; the empty canvas shows meanwhile. */}
      <Suspense fallback={null}>
        <Text
          font={TITLE_FONT_URL}
          position={[0, 0, 0.002]}
          fontSize={0.11}
          letterSpacing={0.02}
          color={TEXT_COLOR}
          anchorX="center"
          anchorY="middle"
        >
          Image unavailable
        </Text>
      </Suspense>
    </FrameShell>
  );
}
