// Everything around an artwork's picture on its wall slot: dark wood frame, white mat, wall label, hover glow
// and the most-reacted highlight (halo, gold leaf, sparkles).
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, MeshStandardMaterial } from 'three';
import ArtworkLabel from './ArtworkLabel.jsx';
import FrameGlow from './FrameGlow.jsx';
import { getArtistLine } from './utils/artworkInfo.js';
import {
  FRAME_DEPTH,
  FRAME_WIDTH,
  HOVER_GLOW_COLOR,
  HOVER_GLOW_INTENSITY,
  LABEL_PLATE,
  MAT_WIDTH,
} from '../../config/gallerySettings.js';

const WALL_GAP = 0.05; // slot positions sit 5 cm in front of the wall
const LABEL_GAP = 0.12; // horizontal gap between frame and label
const MAT_COLOR = '#fbfaf6';

// Four thin wooden bars around the mat.
function FrameBars({ innerWidth, innerHeight, material }) {
  const outerWidth = innerWidth + FRAME_WIDTH * 2;
  const z = FRAME_DEPTH / 2 - WALL_GAP + 0.005;
  const bars = [
    {
      position: [0, innerHeight / 2 + FRAME_WIDTH / 2, z],
      size: [outerWidth, FRAME_WIDTH, FRAME_DEPTH],
    },
    {
      position: [0, -innerHeight / 2 - FRAME_WIDTH / 2, z],
      size: [outerWidth, FRAME_WIDTH, FRAME_DEPTH],
    },
    {
      position: [-innerWidth / 2 - FRAME_WIDTH / 2, 0, z],
      size: [FRAME_WIDTH, innerHeight, FRAME_DEPTH],
    },
    {
      position: [innerWidth / 2 + FRAME_WIDTH / 2, 0, z],
      size: [FRAME_WIDTH, innerHeight, FRAME_DEPTH],
    },
  ];
  return bars.map((bar, i) => (
    <mesh key={i} position={bar.position} material={material}>
      <boxGeometry args={bar.size} />
    </mesh>
  ));
}

// width/height: size of the picture area in meters; children draw the picture as a width x height surface
// centered at the origin (they are placed on the mat's front face).
// highlighted: hovered or aimed at (warm glow on the wood); featured: most-reacted artwork (FrameGlow);
// reducedMotion and isNarrow tune that highlight (no motion, fewer sparkles).
export default function FrameShell({
  artwork,
  slot,
  theme,
  highlighted,
  featured,
  reducedMotion,
  isNarrow,
  width,
  height,
  children,
}) {
  const matWidth = width + MAT_WIDTH * 2;
  const matHeight = height + MAT_WIDTH * 2;
  const outerWidth = matWidth + FRAME_WIDTH * 2;
  const outerHeight = matHeight + FRAME_WIDTH * 2;
  const frontZ = FRAME_DEPTH - WALL_GAP + 0.005; // front face of the frame bars
  const matZ = frontZ - 0.02; // mat is recessed slightly behind the frame face

  const frameMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        roughness: 0.55,
        metalness: 0.1,
        emissive: HOVER_GLOW_COLOR,
        emissiveIntensity: 0,
      }),
    []
  );
  useEffect(() => () => frameMaterial.dispose(), [frameMaterial]);
  useEffect(() => {
    frameMaterial.color.set(theme.frameWood);
  }, [frameMaterial, theme.frameWood]);

  // Smoothly fade the hover glow in and out.
  useFrame((_, delta) => {
    const target = highlighted ? HOVER_GLOW_INTENSITY : 0;
    frameMaterial.emissiveIntensity = MathUtils.damp(
      frameMaterial.emissiveIntensity,
      target,
      12,
      delta
    );
  });

  const labelPosition = [
    outerWidth / 2 + LABEL_GAP + LABEL_PLATE.width / 2,
    -outerHeight / 2 + LABEL_PLATE.height / 2,
    -WALL_GAP + LABEL_PLATE.depth / 2,
  ];

  return (
    // userData.slot lets FramePicker find which artwork a ray hit.
    <group
      position={slot.position}
      rotation={[0, slot.rotationY, 0]}
      userData={{ slot: slot.slot }}
    >
      <FrameGlow
        outerWidth={outerWidth}
        outerHeight={outerHeight}
        innerWidth={matWidth}
        innerHeight={matHeight}
        wallZ={-WALL_GAP + 0.004}
        frontZ={frontZ}
        active={featured}
        reducedMotion={reducedMotion}
        compact={isNarrow}
      />
      <FrameBars innerWidth={matWidth} innerHeight={matHeight} material={frameMaterial} />
      {/* Backing board fills the frame so the wall does not show through. */}
      <mesh position={[0, 0, (matZ - WALL_GAP) / 2]}>
        <boxGeometry args={[matWidth, matHeight, matZ + WALL_GAP]} />
        <meshStandardMaterial color={MAT_COLOR} roughness={0.95} />
      </mesh>
      <group position={[0, 0, matZ + 0.002]}>{children}</group>
      <ArtworkLabel
        title={artwork.title}
        artistLine={getArtistLine(artwork)}
        position={labelPosition}
        theme={theme}
      />
    </group>
  );
}
