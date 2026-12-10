// The exhibition title (exhibition.title) lettered high on the south wall, with the curator's name underneath.
import { Text } from '@react-three/drei';
import { ROOM } from '../../config/roomLayout.js';
import { LABEL_FONT_URL, TITLE_FONT_URL } from '../../config/gallerySettings.js';

const TITLE_BASELINE = 3.4; // meters above the floor; long titles wrap upwards from here
const SUBTITLE_HEIGHT = 3.23;
const WALL_OFFSET = 0.01;
const MAX_TITLE_WIDTH = 9; // meters; titles up to 80 characters wrap onto a second line

export default function ExhibitionTitle({ title, curatorName, theme }) {
  return (
    <group position={[0, 0, ROOM.depth / 2 - WALL_OFFSET]} rotation={[0, Math.PI, 0]}>
      <Text
        font={TITLE_FONT_URL}
        position={[0, TITLE_BASELINE, 0]}
        fontSize={0.3}
        letterSpacing={0.02}
        lineHeight={1.15}
        maxWidth={MAX_TITLE_WIDTH}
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
          {`Küratör: ${curatorName}`}
        </Text>
      )}
    </group>
  );
}
