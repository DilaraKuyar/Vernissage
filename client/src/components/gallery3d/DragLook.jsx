// Drag-to-look: one finger on touch screens, or the mouse when pointer lock is unavailable.
import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Euler, MathUtils } from 'three';
import { MAX_PITCH, TOUCH_LOOK_SENSITIVITY } from '../../config/gallerySettings.js';

const euler = new Euler(0, 0, 0, 'YXZ');

export default function DragLook({ enabled, allowMouse }) {
  const camera = useThree((state) => state.camera);
  const domElement = useThree((state) => state.gl.domElement);
  const drag = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;

    const onPointerDown = (event) => {
      const allowed =
        event.pointerType === 'touch' || (allowMouse && event.pointerType === 'mouse');
      if (!allowed || drag.current) return;
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const onPointerMove = (event) => {
      const current = drag.current;
      if (!current || current.id !== event.pointerId) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      current.x = event.clientX;
      current.y = event.clientY;

      euler.setFromQuaternion(camera.quaternion);
      euler.y += dx * TOUCH_LOOK_SENSITIVITY;
      euler.x = MathUtils.clamp(euler.x + dy * TOUCH_LOOK_SENSITIVITY, -MAX_PITCH, MAX_PITCH);
      euler.z = 0;
      camera.quaternion.setFromEuler(euler);
    };
    const onPointerEnd = (event) => {
      if (drag.current?.id === event.pointerId) drag.current = null;
    };

    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('pointermove', onPointerMove);
    domElement.addEventListener('pointerup', onPointerEnd);
    domElement.addEventListener('pointercancel', onPointerEnd);
    return () => {
      drag.current = null;
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerup', onPointerEnd);
      domElement.removeEventListener('pointercancel', onPointerEnd);
    };
  }, [enabled, allowMouse, camera, domElement]);

  return null;
}
