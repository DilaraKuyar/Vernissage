// Soft, slowly breathing brass halo on the wall around a frame; marks the exhibition's most-reacted artwork.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, ShaderMaterial, Vector2 } from 'three';
import {
  FEATURED_GLOW_COLOR,
  FEATURED_GLOW_OPACITY,
  FEATURED_GLOW_PULSE_SECONDS,
  FEATURED_GLOW_SPREAD,
} from '../../config/gallerySettings.js';

const PULSE_DEPTH = 0.3; // share of the opacity that rises and falls with each breath
const FADE_SPEED = 3; // how fast the halo appears or moves to another artwork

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

// width/height: the frame's outer size in meters; z: depth just in front of the wall; active fades it in or out.
export default function FrameGlow({ width, height, z, active }) {
  const meshRef = useRef(null);
  const strength = useRef(0);

  const material = useMemo(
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
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    material.uniforms.halfSize.value.set(width / 2, height / 2);
  }, [material, width, height]);

  useFrame(({ clock }, delta) => {
    strength.current = MathUtils.damp(strength.current, active ? 1 : 0, FADE_SPEED, delta);
    const phase = (clock.elapsedTime / FEATURED_GLOW_PULSE_SECONDS) * Math.PI * 2;
    const breath = 1 - PULSE_DEPTH * (0.5 + 0.5 * Math.sin(phase));
    material.uniforms.opacity.value = FEATURED_GLOW_OPACITY * strength.current * breath;
    if (meshRef.current) meshRef.current.visible = strength.current > 0.002;
  });

  return (
    // raycast is disabled so the halo never changes what counts as clicking or hovering the artwork.
    <mesh ref={meshRef} position={[0, 0, z]} material={material} raycast={() => null}>
      <planeGeometry args={[width + FEATURED_GLOW_SPREAD * 2, height + FEATURED_GLOW_SPREAD * 2]} />
    </mesh>
  );
}
