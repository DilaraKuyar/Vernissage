// Small wall plaque next to an artwork showing its title and artist line.
import { Suspense } from 'react';
import { Text } from '@react-three/drei';
import { LABEL_FONT_URL, LABEL_PLATE } from '../../config/gallerySettings.js';

const PADDING = 0.022;
const MAX_TITLE_CHARS = 60;

function shorten(text, max) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export default function ArtworkLabel({ title, artistLine, position, theme }) {
  const textWidth = LABEL_PLATE.width - PADDING * 2;
  const textZ = LABEL_PLATE.depth / 2 + 0.001;
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[LABEL_PLATE.width, LABEL_PLATE.height, LABEL_PLATE.depth]} />
        <meshStandardMaterial color={theme.labelPlate} roughness={0.8} />
      </mesh>
      {/* drei Text suspends while its font loads; keep that from holding back the artworks. */}
      <Suspense fallback={null}>
        <Text
          font={LABEL_FONT_URL}
          position={[-textWidth / 2, LABEL_PLATE.height / 2 - PADDING, textZ]}
          fontSize={0.024}
          lineHeight={1.2}
          maxWidth={textWidth}
          color={theme.labelText}
          anchorX="left"
          anchorY="top"
        >
          {shorten(title || 'Untitled', MAX_TITLE_CHARS)}
        </Text>
        <Text
          font={LABEL_FONT_URL}
          position={[-textWidth / 2, -LABEL_PLATE.height / 2 + PADDING, textZ]}
          fontSize={0.019}
          maxWidth={textWidth}
          color={theme.labelText}
          fillOpacity={0.75}
          anchorX="left"
          anchorY="bottom"
        >
          {artistLine}
        </Text>
      </Suspense>
    </group>
  );
}
