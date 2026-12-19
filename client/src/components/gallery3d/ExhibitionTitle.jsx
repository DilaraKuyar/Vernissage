// The exhibition title (exhibition.title) lettered high on the south wall, with the curator's name underneath.
import { Component, Suspense } from 'react';
import { Text } from '@react-three/drei';
import { ROOM } from '../../config/roomLayout.js';
import { LABEL_FONT_URL, TITLE_FONT_URL } from '../../config/gallerySettings.js';
import { useMediaQuery } from './hooks/useMediaQuery.js';
import { NARROW_QUERY } from './hooks/useDeviceProfile.js';

const TITLE_BASELINE = 3.4; // meters above the floor; long titles wrap upwards from here
const SUBTITLE_HEIGHT = 3.23;
const WALL_OFFSET = 0.01;
// Titles up to 80 characters wrap onto a second line. Phones see only about 4.5 m of this wall from the start
// position, so there the title wraps narrower and smaller (three lines at most, still below the ceiling).
const WIDE_TITLE = { maxWidth: 9, fontSize: 0.3 }; // meters
const NARROW_TITLE = { maxWidth: 4, fontSize: 0.22 };

// Keeps a font or text-rendering failure from crashing the entire 3D gallery scene.
class TitleErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('3D exhibition title failed to render:', error);
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

export default function ExhibitionTitle({ title, curatorName, theme }) {
  const isNarrow = useMediaQuery(NARROW_QUERY);
  const { maxWidth, fontSize } = isNarrow ? NARROW_TITLE : WIDE_TITLE;
  return (
    <TitleErrorBoundary>
      <Suspense fallback={null}>
        <group position={[0, 0, ROOM.depth / 2 - WALL_OFFSET]} rotation={[0, Math.PI, 0]}>
          <Text
            font={TITLE_FONT_URL}
            position={[0, TITLE_BASELINE, 0]}
            fontSize={fontSize}
            letterSpacing={0.02}
            lineHeight={1.15}
            maxWidth={maxWidth}
            textAlign="center"
            color={theme.titleColor}
            anchorX="center"
            anchorY="bottom"
          >
            {title}
          </Text>
          {curatorName && (
            <Text
              font={LABEL_FONT_URL}
              position={[0, SUBTITLE_HEIGHT, 0]}
              fontSize={0.095}
              letterSpacing={0.08}
              color={theme.titleColor}
              fillOpacity={0.7}
              anchorX="center"
              anchorY="middle"
            >
              {`Curated by ${curatorName}`}
            </Text>
          )}
        </group>
      </Suspense>
    </TitleErrorBoundary>
  );
}
