// Raycasts to find which framed artwork the user points at (mouse/touch position, or screen center while
// pointer-locked) and selects it on click, tap or E. Reports slot numbers from roomLayout.js.
// Not to be confused with editor/ArtworkPicker.jsx, which picks artworks from the collection.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Raycaster, Vector2 } from 'three';
import { CLICK_MOVE_TOLERANCE } from '../../config/gallerySettings.js';
import { isTypingTarget } from './utils/keyboard.js';

const PICK_DISTANCE = 20;
const CENTER = new Vector2(0, 0);

// Walks up the parent chain to find the artwork group's slot number.
function findSlot(object) {
  for (let node = object; node; node = node.parent) {
    if (node.userData?.slot !== undefined) return node.userData.slot;
  }
  return null;
}

export default function FramePicker({ enabled, isLocked, mode, onTargetChange, onSelect }) {
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const domElement = useThree((state) => state.gl.domElement);
  const raycaster = useMemo(() => {
    const r = new Raycaster();
    r.far = PICK_DISTANCE;
    return r;
  }, []);
  const pointer = useMemo(() => new Vector2(), []);
  const target = useRef(null);
  const press = useRef(null);

  // Handlers read the latest props through this ref so listeners are attached only once.
  const live = useRef({});
  live.current = { enabled, isLocked, mode, onTargetChange, onSelect };

  useEffect(() => {
    // Returns the slot under the given normalized device coordinates, or null.
    const pickAt = (ndc) => {
      if (!live.current.enabled) return null;
      raycaster.setFromCamera(ndc, camera);
      const [firstHit] = raycaster.intersectObjects(scene.children, true);
      return firstHit ? findSlot(firstHit.object) : null;
    };
    const toNdc = (event) => {
      const rect = domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      return pointer;
    };
    const setTarget = (slot) => {
      if (target.current === slot) return;
      target.current = slot;
      domElement.style.cursor = slot !== null && !live.current.isLocked ? 'pointer' : '';
      live.current.onTargetChange(slot);
    };

    const onPointerMove = (event) => {
      if (live.current.isLocked || event.pointerType !== 'mouse') return;
      setTarget(pickAt(toNdc(event)));
    };
    const onPointerLeave = () => {
      if (!live.current.isLocked) setTarget(null);
    };
    const onPointerDown = (event) => {
      if (event.button !== 0) return;
      press.current = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event) => {
      const start = press.current;
      press.current = null;
      if (!start || event.button !== 0) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      if (moved > CLICK_MOVE_TOLERANCE) return;
      // While pointer-locked the mouse position is frozen, so aim with the screen center (crosshair).
      const slot = pickAt(live.current.isLocked ? CENTER : toNdc(event));
      if (slot !== null) live.current.onSelect(slot);
    };
    const onKeyDown = (event) => {
      if (event.code !== 'KeyE' || live.current.mode !== 'walk' || isTypingTarget(event)) return;
      if (target.current !== null) live.current.onSelect(target.current);
    };

    domElement.addEventListener('pointermove', onPointerMove);
    domElement.addEventListener('pointerleave', onPointerLeave);
    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerleave', onPointerLeave);
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [camera, scene, domElement, raycaster, pointer]);

  // Reset the hover target whenever the lock state flips (cursor vs. crosshair).
  useEffect(() => {
    target.current = null;
    domElement.style.cursor = '';
    live.current.onTargetChange(null);
  }, [isLocked, domElement]);

  // While locked, continuously check what the crosshair is aiming at.
  useFrame(() => {
    if (!isLocked || !enabled) return;
    raycaster.setFromCamera(CENTER, camera);
    const [firstHit] = raycaster.intersectObjects(scene.children, true);
    const slot = firstHit ? findSlot(firstHit.object) : null;
    if (target.current !== slot) {
      target.current = slot;
      onTargetChange(slot);
    }
  });

  return null;
}
