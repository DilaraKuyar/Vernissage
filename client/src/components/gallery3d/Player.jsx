// First-person walking: pointer-lock mouse look, WASD/arrow movement, Shift to run, wall/bench collision and head bob.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import { MathUtils, Vector3 } from 'three';
import { ROOM } from '../../config/roomLayout.js';
import {
  BENCH,
  BENCH_MARGIN,
  EYE_HEIGHT,
  HEAD_BOB_AMPLITUDE,
  HEAD_BOB_FREQUENCY,
  RUN_MULTIPLIER,
  WALK_SPEED,
  WALL_MARGIN,
} from '../../config/gallerySettings.js';
import { isTypingTarget } from './utils/keyboard.js';

const FORWARD_KEYS = ['KeyW', 'ArrowUp'];
const BACKWARD_KEYS = ['KeyS', 'ArrowDown'];
const LEFT_KEYS = ['KeyA', 'ArrowLeft'];
const RIGHT_KEYS = ['KeyD', 'ArrowRight'];
const RUN_KEYS = ['ShiftLeft', 'ShiftRight'];
const TRACKED_KEYS = new Set([
  ...FORWARD_KEYS,
  ...BACKWARD_KEYS,
  ...LEFT_KEYS,
  ...RIGHT_KEYS,
  ...RUN_KEYS,
]);

const forward = new Vector3();
const right = new Vector3();
const move = new Vector3();

// Keeps the camera inside the walls and outside the bench; slides along the bench when possible.
function constrainPosition(nextX, nextZ, prevX, prevZ) {
  const limitX = ROOM.width / 2 - WALL_MARGIN;
  const limitZ = ROOM.depth / 2 - WALL_MARGIN;
  let x = MathUtils.clamp(nextX, -limitX, limitX);
  let z = MathUtils.clamp(nextZ, -limitZ, limitZ);

  const benchX = BENCH.width / 2 + BENCH_MARGIN;
  const benchZ = BENCH.depth / 2 + BENCH_MARGIN;
  if (Math.abs(x) < benchX && Math.abs(z) < benchZ) {
    if (Math.abs(prevX) >= benchX) x = prevX;
    else if (Math.abs(prevZ) >= benchZ) z = prevZ;
    else {
      x = prevX;
      z = prevZ;
    }
  }
  return [x, z];
}

function anyPressed(pressed, codes) {
  return codes.some((code) => pressed.has(code));
}

export default function Player({
  active,
  pointerLockEnabled,
  controlsRef,
  walkingSound,
  onLock,
  onUnlock,
}) {
  const camera = useThree((state) => state.camera);
  const pressed = useRef(new Set());
  const bob = useRef({ phase: 0, offset: 0 });
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const onKeyDown = (event) => {
      // Keys typed into a form elsewhere on the page (e.g. a comment) must not move the camera.
      if (!TRACKED_KEYS.has(event.code) || isTypingTarget(event)) return;
      pressed.current.add(event.code);
      if (activeRef.current) event.preventDefault();
    };
    const onKeyUp = (event) => pressed.current.delete(event.code);
    const clear = () => pressed.current.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clear);
    };
  }, []);

  useEffect(() => {
    if (!active) {
      pressed.current.clear();
      walkingSound?.tick('player', false, false, 0.1);
    }
  }, [active, walkingSound]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    if (!active) {
      bob.current.offset = 0;
      walkingSound?.tick('player', false, false, delta);
      return;
    }
    const keys = pressed.current;
    const inputZ =
      (anyPressed(keys, FORWARD_KEYS) ? 1 : 0) - (anyPressed(keys, BACKWARD_KEYS) ? 1 : 0);
    const inputX = (anyPressed(keys, RIGHT_KEYS) ? 1 : 0) - (anyPressed(keys, LEFT_KEYS) ? 1 : 0);
    const isMoving = inputX !== 0 || inputZ !== 0;
    const isRunning = anyPressed(keys, RUN_KEYS);
    let actuallyMoved = false;

    if (isMoving) {
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      right.set(-forward.z, 0, forward.x);
      const speed = WALK_SPEED * (isRunning ? RUN_MULTIPLIER : 1);
      move
        .set(0, 0, 0)
        .addScaledVector(forward, inputZ)
        .addScaledVector(right, inputX)
        .normalize()
        .multiplyScalar(speed * delta);

      const prevX = camera.position.x;
      const prevZ = camera.position.z;
      const [x, z] = constrainPosition(prevX + move.x, prevZ + move.z, prevX, prevZ);
      camera.position.x = x;
      camera.position.z = z;
      actuallyMoved = Math.hypot(x - prevX, z - prevZ) > 0.001;

      bob.current.phase += delta * HEAD_BOB_FREQUENCY * (speed / WALK_SPEED);
      bob.current.offset = Math.sin(bob.current.phase) * HEAD_BOB_AMPLITUDE;
    } else {
      bob.current.offset = MathUtils.damp(bob.current.offset, 0, 8, delta);
    }
    camera.position.y = EYE_HEIGHT + bob.current.offset;
    walkingSound?.tick('player', actuallyMoved, isRunning, delta);
  });

  if (!pointerLockEnabled) return null;
  // The selector matches nothing on purpose: locking happens only through the "Start walking" button.
  return (
    <PointerLockControls
      ref={controlsRef}
      selector="#gallery-no-auto-lock"
      onLock={onLock}
      onUnlock={onUnlock}
    />
  );
}
