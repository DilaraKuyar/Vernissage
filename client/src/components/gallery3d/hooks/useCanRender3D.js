// Decides whether a page should open the 3D room by default: false without WebGL or on screens narrower than 768 px.
import { useState } from 'react';
import { useMediaQuery } from './useMediaQuery.js';
import { NARROW_QUERY } from './useDeviceProfile.js';

let webglSupported = null; // checked once per page load

// Creates a throwaway canvas, asks for a WebGL context, then releases it right away.
export function hasWebGL() {
  if (webglSupported !== null) return webglSupported;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    webglSupported = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglSupported = false;
  }
  return webglSupported;
}

export function useCanRender3D() {
  const [webgl] = useState(hasWebGL);
  const isNarrow = useMediaQuery(NARROW_QUERY);
  return webgl && !isNarrow;
}
