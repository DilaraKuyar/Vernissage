// One framed artwork on its wall slot: texture-mapped canvas, white mat, dark wood frame, wall label and hover glow.
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { MathUtils, MeshStandardMaterial, SRGBColorSpace } from 'three';
import ArtworkLabel from './ArtworkLabel.jsx';
import { getArtistLine, resolveImageUrl } from './utils/artworkInfo.js';
import {
  FRAME_DEPTH,
  FRAME_WIDTH,
  HOVER_GLOW_COLOR,
  HOVER_GLOW_INTENSITY,
  LABEL_PLATE,
  MAT_WIDTH,
  MAX_ART_HEIGHT,
  MAX_ART_WIDTH,
} from '../../config/gallerySettings.js';

const WALL_GAP = 0.05; // slot positions sit 5 cm in front of the wall
const LABEL_GAP = 0.12; // horizontal gap between frame and label
const MAT_COLOR = '#fbfaf6';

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

// artwork: ArtworkSummary from the API; slot: the matching entry from roomLayout.js.
export default function Frame({ artwork, slot, theme, highlighted }) {
  const texture = useTexture(resolveImageUrl(artwork.imageUrl));
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());

  useMemo(() => {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(8, maxAnisotropy);
    texture.needsUpdate = true;
  }, [texture, maxAnisotropy]);

  const { width, height } = useMemo(() => fitToBounds(texture.image), [texture]);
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
      <FrameBars innerWidth={matWidth} innerHeight={matHeight} material={frameMaterial} />
      {/* Backing board fills the frame so the wall does not show through. */}
      <mesh position={[0, 0, (matZ - WALL_GAP) / 2]}>
        <boxGeometry args={[matWidth, matHeight, matZ + WALL_GAP]} />
        <meshStandardMaterial color={MAT_COLOR} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0, matZ + 0.002]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={texture} roughness={0.85} />
      </mesh>
      <ArtworkLabel
        title={artwork.title}
        artistLine={getArtistLine(artwork)}
        position={labelPosition}
        theme={theme}
      />
    </group>
  );
}
