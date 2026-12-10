// The most-reacted artwork's highlight: a slowly breathing brass halo on the wall, a thin gold leaf strip on the
// frame's inner edge and gold sparkles around it. Fades in and out when another artwork takes the lead.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, MeshStandardMaterial, ShaderMaterial, Vector2 } from 'three';
import FrameSparkles from './FrameSparkles.jsx';
import {
  FEATURED_GLOW_COLOR,
  FEATURED_GLOW_OPACITY,
  FEATURED_GLOW_PULSE_DEPTH,
  FEATURED_GLOW_PULSE_SECONDS,
  FEATURED_GLOW_SPREAD,
  FEATURED_LEAF_COLOR,
  FEATURED_LEAF_WIDTH,
} from '../../config/gallerySettings.js';

const FADE_SPEED = 3; // how fast the highlight appears or moves to another artwork
const SPREAD_BREATH = 0.15; // the halo reaches this share further out at the top of each breath
const STILL_BREATH = 0.7; // fixed breath level when the visitor prefers reduced motion
const LEAF_GLOW = [0.15, 0.4]; // emissive intensity of the gold leaf at the bottom and top of a breath

const vertexShader = /* glsl */ `
  varying vec2 vPosition;
  void main() {
    vPosition = position.xy; // meters from the frame center
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Opacity falls off with the distance from the frame's outer edge (a rounded rectangle "glow").
const fragmentShader = /* glsl */ `
  uniform vec3 color;
  uniform float opacity;
  uniform vec2 halfSize;
  uniform float spread;
  varying vec2 vPosition;
  void main() {
    vec2 q = abs(vPosition) - halfSize;
    float outside = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float falloff = 1.0 - smoothstep(0.0, spread, outside);
    gl_FragColor = vec4(color, opacity * falloff * falloff);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// 0..1: where the slow breath is right now (0 = faintest, 1 = brightest).
function breathAt(seconds, still) {
  if (still) return STILL_BREATH;
  return 0.5 + 0.5 * Math.sin((seconds / FEATURED_GLOW_PULSE_SECONDS) * Math.PI * 2);
}

// Four thin strips lying on the frame bars' front face, right against the mat.
function GoldLeaf({ innerWidth, innerHeight, z, material }) {
  const w = FEATURED_LEAF_WIDTH;
  const strips = [
    { position: [0, innerHeight / 2 + w / 2, z], size: [innerWidth + w * 2, w] },
    { position: [0, -innerHeight / 2 - w / 2, z], size: [innerWidth + w * 2, w] },
    { position: [-innerWidth / 2 - w / 2, 0, z], size: [w, innerHeight] },
    { position: [innerWidth / 2 + w / 2, 0, z], size: [w, innerHeight] },
  ];
  return strips.map((strip, i) => (
    <mesh key={i} position={strip.position} material={material} raycast={() => null}>
      <planeGeometry args={strip.size} />
    </mesh>
  ));
}

// outerWidth/outerHeight: the frame's outer size; innerWidth/innerHeight: the opening the mat fills (meters).
// wallZ: depth just in front of the wall; frontZ: the frame bars' front face. active fades the highlight in/out;
// reducedMotion stops the breathing and the sparkles' drift; compact means a narrow screen (fewer sparkles).
export default function FrameGlow({
  outerWidth,
  outerHeight,
  innerWidth,
  innerHeight,
  wallZ,
  frontZ,
  active,
  reducedMotion,
  compact,
}) {
  const groupRef = useRef(null);
  const strength = useRef(0);

  const haloMaterial = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          color: { value: new Color(FEATURED_GLOW_COLOR) },
          opacity: { value: 0 },
          halfSize: { value: new Vector2() },
          spread: { value: FEATURED_GLOW_SPREAD },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
      }),
    []
  );
  const leafMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: FEATURED_LEAF_COLOR,
        emissive: FEATURED_LEAF_COLOR,
        emissiveIntensity: LEAF_GLOW[0],
        metalness: 0.6,
        roughness: 0.35,
        transparent: true,
        opacity: 0,
      }),
    []
  );
  useEffect(
    () => () => {
      haloMaterial.dispose();
      leafMaterial.dispose();
    },
    [haloMaterial, leafMaterial]
  );
  useEffect(() => {
    haloMaterial.uniforms.halfSize.value.set(outerWidth / 2, outerHeight / 2);
  }, [haloMaterial, outerWidth, outerHeight]);

  useFrame(({ clock }, delta) => {
    strength.current = MathUtils.damp(strength.current, active ? 1 : 0, FADE_SPEED, delta);
    const visible = strength.current > 0.002;
    if (groupRef.current) groupRef.current.visible = visible;
    if (!visible) return;

    const breath = breathAt(clock.elapsedTime, reducedMotion);
    const halo = haloMaterial.uniforms;
    halo.opacity.value =
      FEATURED_GLOW_OPACITY * strength.current * (1 - FEATURED_GLOW_PULSE_DEPTH * (1 - breath));
    halo.spread.value = FEATURED_GLOW_SPREAD * (1 + SPREAD_BREATH * breath);
    leafMaterial.opacity = strength.current;
    leafMaterial.emissiveIntensity = MathUtils.lerp(LEAF_GLOW[0], LEAF_GLOW[1], breath);
  });

  const haloMargin = FEATURED_GLOW_SPREAD * (1 + SPREAD_BREATH) * 2;

  return (
    // Nothing here takes part in raycasting, so clicking and hovering the artwork work exactly as before.
    <group ref={groupRef} visible={false}>
      <mesh position={[0, 0, wallZ]} material={haloMaterial} raycast={() => null}>
        <planeGeometry args={[outerWidth + haloMargin, outerHeight + haloMargin]} />
      </mesh>
      <GoldLeaf
        innerWidth={innerWidth}
        innerHeight={innerHeight}
        z={frontZ + 0.0015}
        material={leafMaterial}
      />
      <FrameSparkles
        outerWidth={outerWidth}
        outerHeight={outerHeight}
        strength={strength}
        compact={compact}
        still={reducedMotion}
      />
    </group>
  );
}
