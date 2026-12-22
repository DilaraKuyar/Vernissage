// Focus/tour camera: glides the camera to a point in front of the focused artwork, or back to the start position
// when the tour has ended, with eased motion. On phones it frames the artwork in the band the bottom sheet and the
// top buttons actually leave free.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import {
  CAMERA_FOV,
  EYE_HEIGHT,
  FOCUS_DISTANCE,
  FOCUS_DURATION,
  FRAME_WIDTH,
  INFO_PANEL_INSET_PX,
  INFO_SHEET_FRACTION,
  MAT_WIDTH,
  MAX_ART_HEIGHT,
  MAX_ART_WIDTH,
  RETURN_HOME_DURATION,
  SHEET_FRAME_GAP_PX,
  START_LOOK_AT,
  START_POSITION,
  WALL_MARGIN,
} from '../../config/gallerySettings.js';
import { ROOM } from '../../config/roomLayout.js';
import { slotCenter, slotNormal } from './utils/slotMath.js';

const UP = new Vector3(0, 1, 0);
const lookMatrix = new Matrix4();
const HOME_POSITION = new Vector3(...START_POSITION);
const HOME_LOOK_AT = new Vector3(...START_LOOK_AT);
const TAN_HALF_FOV = Math.tan((CAMERA_FOV * Math.PI) / 360);

// Largest possible framed artwork plus a little breathing room (meters, half sizes).
const FRAMED_HALF_WIDTH = MAX_ART_WIDTH / 2 + MAT_WIDTH + FRAME_WIDTH + 0.1;
const FRAMED_HALF_HEIGHT = MAX_ART_HEIGHT / 2 + MAT_WIDTH + FRAME_WIDTH + 0.05;

const DISTANCE_STEP = 1.03; // phones: how much further back each fitting attempt steps
const MIN_FREE_BAND = 0.2; // phones: smallest free band (in -1..1 screen units) even under a very tall sheet
const probe = new PerspectiveCamera(CAMERA_FOV, 1, 0.05, 60); // test camera for the fitting check
const corner = new Vector3();

// Wide screens (side panel): stay FOCUS_DISTANCE away and slide sideways so the artwork is centered in the
// space left of the panel.
function sidePanelPose(center, normal, right, size) {
  const aspect = size.width / size.height;
  const panelFraction = Math.min(INFO_PANEL_INSET_PX / size.width, 0.5);
  const sideShift = panelFraction * TAN_HALF_FOV * FOCUS_DISTANCE * aspect;
  const position = center
    .clone()
    .addScaledVector(normal, FOCUS_DISTANCE)
    .addScaledVector(right, sideShift);
  position.y = EYE_HEIGHT;
  // Look straight at the wall (parallel to the normal) so the shifted artwork stays undistorted.
  const lookAt = center.clone().addScaledVector(right, sideShift);
  return { position, lookAt };
}

// The free band between the top buttons and the bottom sheet, in screen units (-1 bottom .. 1 top).
// insets.top / insets.bottom are pixels of the room covered at the top and bottom (bottom null = not measured yet).
function freeBand(size, insets) {
  const topPx = (insets.top ?? 0) + SHEET_FRAME_GAP_PX;
  const bottomPx = (insets.bottom ?? size.height * INFO_SHEET_FRACTION) + SHEET_FRAME_GAP_PX;
  const top = 1 - (2 * topPx) / size.height;
  const bottom = Math.min(-1 + (2 * bottomPx) / size.height, top - MIN_FREE_BAND);
  return { top, bottom };
}

// True when all four corners of the largest framed artwork land inside the free band and the screen width.
function fitsBand(position, lookAt, center, right, band, size) {
  probe.aspect = size.width / size.height;
  probe.updateProjectionMatrix();
  probe.position.copy(position);
  probe.lookAt(lookAt);
  probe.updateMatrixWorld();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      corner.copy(center).addScaledVector(right, sx * FRAMED_HALF_WIDTH);
      corner.y += sy * FRAMED_HALF_HEIGHT;
      corner.project(probe);
      if (Math.abs(corner.x) > 1 || corner.y > band.top || corner.y < band.bottom) return false;
    }
  }
  return true;
}

// Phones (bottom sheet): aim so the artwork's center sits in the middle of the free band, then step back until
// the whole frame fits in it (never through the opposite wall).
function sheetPose(center, normal, right, size, insets) {
  const band = freeBand(size, insets);
  const middle = (band.top + band.bottom) / 2;
  const halfBand = (band.top - band.bottom) / 2;
  const aspect = size.width / size.height;
  const roomSpan = Math.abs(normal.x) > Math.abs(normal.z) ? ROOM.width : ROOM.depth;
  const maxDistance = roomSpan - WALL_MARGIN - 0.1;
  let distance = Math.min(
    maxDistance,
    Math.max(
      FOCUS_DISTANCE,
      FRAMED_HALF_WIDTH / (TAN_HALF_FOV * aspect),
      FRAMED_HALF_HEIGHT / (TAN_HALF_FOV * halfBand)
    )
  );
  for (;;) {
    const position = center.clone().addScaledVector(normal, distance);
    position.y = EYE_HEIGHT;
    const lookAt = center.clone();
    lookAt.y -= middle * TAN_HALF_FOV * distance;
    if (distance >= maxDistance || fitsBand(position, lookAt, center, right, band, size)) {
      return { position, lookAt };
    }
    distance = Math.min(distance * DISTANCE_STEP, maxDistance);
  }
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

// Camera pose in front of a slot, centered in the part of the screen the info panel leaves free.
function focusPose(slot, size, framing) {
  const center = slotCenter(slot);
  const normal = slotNormal(slot.rotationY);
  const right = new Vector3(normal.z, 0, -normal.x); // right-hand side when facing the wall
  if (framing.sheet && size.width > 0 && size.height > 0) {
    return sheetPose(center, normal, right, size, framing);
  }
  return sidePanelPose(center, normal, right, size);
}

function quaternionLookingAt(pose) {
  lookMatrix.lookAt(pose.position, pose.lookAt, UP);
  return new Quaternion().setFromRotationMatrix(lookMatrix);
}

// focusedSlot: roomLayout.js entry of the selected artwork, or null in walk mode.
// returnHome: true while the tour-end card is open; the camera glides back to where the visit started.
// framing: { sheet, top, bottom } - sheet: the info panel is a bottom sheet; top/bottom: pixels of the room
// covered by the top buttons and the (compact) sheet. A change while the camera is still gliding updates where it
// lands; after it has landed the camera stays put.
export default function CameraRig({ focusedSlot, returnHome, framing, walkingSound }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const animation = useRef(null);
  const latestFraming = useRef(framing);

  // Declared before the glide effect so a glide started in the same render already uses the new framing.
  useEffect(() => {
    latestFraming.current = framing;
    const anim = animation.current;
    if (!anim || !anim.focus || !focusedSlot || !framing.sheet) return;
    // Only the destination moves, so the glide continues from where it is without a jump.
    const pose = focusPose(focusedSlot, size, framing);
    anim.toPosition = pose.position;
    anim.toQuaternion = quaternionLookingAt(pose);
  }, [framing, focusedSlot, size]);

  useEffect(() => {
    let target;
    if (focusedSlot) {
      const pose = focusPose(focusedSlot, size, latestFraming.current);
      target = { ...pose, duration: FOCUS_DURATION, focus: true };
    } else if (returnHome) {
      target = { position: HOME_POSITION, lookAt: HOME_LOOK_AT, duration: RETURN_HOME_DURATION };
    } else {
      animation.current = null; // walking: the player controls take over from wherever the camera is
      return;
    }

    const travelDistance = Math.hypot(
      target.position.x - camera.position.x,
      target.position.z - camera.position.z
    );
    animation.current = {
      fromPosition: camera.position.clone(),
      fromQuaternion: camera.quaternion.clone(),
      toPosition: target.position.clone(),
      toQuaternion: quaternionLookingAt(target),
      duration: target.duration,
      focus: Boolean(target.focus),
      travelDistance,
      progress: 0,
    };
  }, [focusedSlot, returnHome, camera, size]);

  useFrame((_, delta) => {
    const anim = animation.current;
    if (!anim) {
      walkingSound?.tick('tour', false, false, delta);
      return;
    }
    anim.progress = Math.min(1, anim.progress + delta / anim.duration);
    const eased = easeInOutCubic(anim.progress);
    camera.position.lerpVectors(anim.fromPosition, anim.toPosition, eased);
    camera.quaternion.slerpQuaternions(anim.fromQuaternion, anim.toQuaternion, eased);
    const isWalkingAcrossRoom =
      anim.travelDistance > 0.4 && anim.progress > 0.04 && anim.progress < 0.92;
    walkingSound?.tick('tour', isWalkingAcrossRoom, false, delta);
    if (anim.progress >= 1) {
      animation.current = null;
      walkingSound?.tick('tour', false, false, delta);
    }
  });

  return null;
}
