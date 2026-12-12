// All scene lights: soft ambient/hemisphere fill, two lights under the ceiling panels and one spotlight per filled slot.
import { useMemo } from 'react';
import { Object3D } from 'three';
import { ROOM } from '../../config/roomLayout.js';
import {
  SPOT_ANGLE,
  SPOT_CEILING_GAP,
  SPOT_DECAY,
  SPOT_DISTANCE,
  SPOT_OFFSET_FROM_WALL,
  SPOT_PENUMBRA,
} from '../../config/gallerySettings.js';
import { slotNormal } from './utils/slotMath.js';

const FILL_LIGHT_X = [-4, 4];

// A spotlight hanging under the ceiling, a little into the room, aimed at the artwork's center.
function ArtworkSpotlight({ slot, theme }) {
  const target = useMemo(() => new Object3D(), []);
  const normal = slotNormal(slot.rotationY);
  const [x, , z] = slot.position;
  const position = [
    x + normal.x * SPOT_OFFSET_FROM_WALL,
    ROOM.height - SPOT_CEILING_GAP,
    z + normal.z * SPOT_OFFSET_FROM_WALL,
  ];
  return (
    <>
      <primitive object={target} position={slot.position} />
      <spotLight
        position={position}
        target={target}
        color={theme.spotColor}
        intensity={theme.spotIntensity}
        angle={SPOT_ANGLE}
        penumbra={SPOT_PENUMBRA}
        distance={SPOT_DISTANCE}
        decay={SPOT_DECAY}
        castShadow={false}
      />
    </>
  );
}

// slots: the roomLayout entries that hold an artwork; spotlights are skipped on narrow screens for performance.
export default function Lighting({ theme, slots, spotlightsEnabled }) {
  return (
    <>
      <ambientLight intensity={theme.ambientIntensity} />
      <hemisphereLight
        args={[theme.hemisphereSky, theme.hemisphereGround, theme.hemisphereIntensity]}
      />
      {FILL_LIGHT_X.map((x) => (
        <pointLight
          key={x}
          position={[x, ROOM.height - 0.4, 0]}
          color={theme.fillColor}
          intensity={theme.fillIntensity}
          decay={1.2}
          distance={14}
        />
      ))}
      {spotlightsEnabled &&
        slots.map((slot) => <ArtworkSpotlight key={slot.slot} slot={slot} theme={theme} />)}
    </>
  );
}
