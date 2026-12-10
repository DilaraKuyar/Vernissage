// Focus/tour camera: glides the camera to a point in front of the focused artwork with eased motion.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Matrix4, Quaternion, Vector3 } from 'three';
import {
  CAMERA_FOV,
  EYE_HEIGHT,
  FOCUS_DISTANCE,
  FOCUS_DURATION,
  FRAME_WIDTH,
  INFO_PANEL_INSET_PX,
  INFO_PANEL_SIDE_MIN_WIDTH,
  INFO_SHEET_FRACTION,
  MAT_WIDTH,
  MAX_ART_HEIGHT,
  MAX_ART_WIDTH,
} from '../../config/gallerySettings.js';
import { slotCenter, slotNormal } from './utils/slotMath.js';

const UP = new Vector3(0, 1, 0);
const lookMatrix = new Matrix4();

// Largest possible framed artwork plus a little breathing room (meters, half sizes).
const FRAMED_HALF_WIDTH = MAX_ART_WIDTH / 2 + MAT_WIDTH + FRAME_WIDTH + 0.1;
const FRAMED_HALF_HEIGHT = MAX_ART_HEIGHT / 2 + MAT_WIDTH + FRAME_WIDTH + 0.05;

// Where to put the camera so the artwork is centered in the screen area the info panel leaves free.
// - Side panel (wide screens): stay FOCUS_DISTANCE away and slide sideways.
// - Bottom sheet (phones): step back until the frame fits, and aim a bit lower so the art sits in the top half.
function focusFraming(viewport) {
  const tanHalfFov = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const aspect = viewport.width / viewport.height;
  if (viewport.width >= INFO_PANEL_SIDE_MIN_WIDTH) {
    const panelFraction = Math.min(INFO_PANEL_INSET_PX / viewport.width, 0.5);
    return {
      distance: FOCUS_DISTANCE,
      sideShift: panelFraction * tanHalfFov * FOCUS_DISTANCE * aspect,
      lookDrop: 0,
    };
  }
  const freeFraction = 1 - INFO_SHEET_FRACTION;
  const distance = Math.max(
    FOCUS_DISTANCE,
    FRAMED_HALF_WIDTH / (tanHalfFov * aspect),
    FRAMED_HALF_HEIGHT / (tanHalfFov * freeFraction)
  );
  return { distance, sideShift: 0, lookDrop: INFO_SHEET_FRACTION * tanHalfFov * distance };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

// focusedSlot: roomLayout.js entry of the selected artwork, or null in walk mode.
export default function CameraRig({ focusedSlot }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const animation = useRef(null);

  useEffect(() => {
    if (!focusedSlot) {
      animation.current = null;
      return;
    }
    const center = slotCenter(focusedSlot);
    const normal = slotNormal(focusedSlot.rotationY);
    const cameraRight = new Vector3(normal.z, 0, -normal.x); // right-hand side when facing the wall
    const { distance, sideShift, lookDrop } = focusFraming(size);
    const toPosition = center
      .clone()
      .addScaledVector(normal, distance)
      .addScaledVector(cameraRight, sideShift);
    toPosition.y = EYE_HEIGHT;
    // Look straight at the wall (parallel to the normal) so the shifted artwork stays undistorted.
    const lookTarget = center.clone().addScaledVector(cameraRight, sideShift);
    lookTarget.y -= lookDrop;
    lookMatrix.lookAt(toPosition, lookTarget, UP);

    animation.current = {
      fromPosition: camera.position.clone(),
      fromQuaternion: camera.quaternion.clone(),
      toPosition,
      toQuaternion: new Quaternion().setFromRotationMatrix(lookMatrix),
      progress: 0,
    };
  }, [focusedSlot, camera, size]);

  useFrame((_, delta) => {
    const anim = animation.current;
    if (!anim) return;
    anim.progress = Math.min(1, anim.progress + delta / FOCUS_DURATION);
    const eased = easeInOutCubic(anim.progress);
    camera.position.lerpVectors(anim.fromPosition, anim.toPosition, eased);
    camera.quaternion.slerpQuaternions(anim.fromQuaternion, anim.toQuaternion, eased);
    if (anim.progress >= 1) animation.current = null;
  });

  return null;
}
