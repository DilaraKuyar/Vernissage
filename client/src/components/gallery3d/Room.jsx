// The gallery shell: reflective wood floor, walls with baseboards, ceiling and emissive light panels; colors come from the theme.
import { useEffect, useMemo } from 'react';
import { MeshReflectorMaterial } from '@react-three/drei';
import { ROOM } from '../../config/roomLayout.js';
import { createWoodTexture, WOOD_TILE_METERS } from './utils/woodTexture.js';

const BASEBOARD_HEIGHT = 0.12;
const BASEBOARD_DEPTH = 0.02;
const LIGHT_PANEL_ROWS = [-3, 0, 3]; // z positions of the long ceiling panels
const LIGHT_PANEL_SIZE = { length: ROOM.width - 4, width: 0.45, thickness: 0.04 };

// One entry per wall: center position, rotation (facing into the room) and length.
function getWalls() {
  const { width, depth, height } = ROOM;
  return [
    { key: 'north', position: [0, height / 2, -depth / 2], rotationY: 0, length: width },
    { key: 'south', position: [0, height / 2, depth / 2], rotationY: Math.PI, length: width },
    { key: 'east', position: [width / 2, height / 2, 0], rotationY: -Math.PI / 2, length: depth },
    { key: 'west', position: [-width / 2, height / 2, 0], rotationY: Math.PI / 2, length: depth },
  ];
}

function Floor({ theme, isNarrow }) {
  const woodTexture = useMemo(() => {
    const texture = createWoodTexture();
    texture.repeat.set(ROOM.width / WOOD_TILE_METERS, ROOM.depth / WOOD_TILE_METERS);
    return texture;
  }, []);
  useEffect(() => () => woodTexture.dispose(), [woodTexture]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[ROOM.width, ROOM.depth]} />
      <MeshReflectorMaterial
        map={woodTexture}
        color={theme.floor}
        resolution={isNarrow ? 256 : 512}
        blur={[400, 120]}
        mixBlur={1}
        mixStrength={theme.floorMirror}
        mixContrast={1}
        mirror={0}
        depthScale={0.8}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.3}
        roughness={0.7}
        metalness={0.05}
      />
    </mesh>
  );
}

function Wall({ wall, theme }) {
  const { height } = ROOM;
  return (
    <group position={[wall.position[0], 0, wall.position[2]]} rotation={[0, wall.rotationY, 0]}>
      <mesh position={[0, height / 2, 0]}>
        <planeGeometry args={[wall.length, height]} />
        <meshStandardMaterial color={theme.wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, BASEBOARD_HEIGHT / 2, BASEBOARD_DEPTH / 2]}>
        <boxGeometry args={[wall.length, BASEBOARD_HEIGHT, BASEBOARD_DEPTH]} />
        <meshStandardMaterial color={theme.baseboard} roughness={0.6} />
      </mesh>
    </group>
  );
}

function Ceiling({ theme }) {
  const { width, depth, height } = ROOM;
  return (
    <group>
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={theme.ceiling} roughness={1} />
      </mesh>
      {LIGHT_PANEL_ROWS.map((z) => (
        <mesh key={z} position={[0, height - LIGHT_PANEL_SIZE.thickness / 2, z]}>
          <boxGeometry
            args={[LIGHT_PANEL_SIZE.length, LIGHT_PANEL_SIZE.thickness, LIGHT_PANEL_SIZE.width]}
          />
          <meshStandardMaterial
            color="#000000"
            emissive={theme.lightPanel}
            emissiveIntensity={theme.lightPanelIntensity}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export default function Room({ theme, isNarrow }) {
  const walls = useMemo(getWalls, []);
  return (
    <group>
      <Floor theme={theme} isNarrow={isNarrow} />
      {walls.map((wall) => (
        <Wall key={wall.key} wall={wall} theme={theme} />
      ))}
      <Ceiling theme={theme} />
    </group>
  );
}
