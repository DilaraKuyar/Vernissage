// Pointer-lock state for walking mode, with a fallback flag when the browser refuses pointer lock entirely.
import { useCallback, useEffect, useRef, useState } from 'react';

// Chrome rejects a new lock for about a second after the user pressed Esc; that is not a real failure.
const RELOCK_COOLDOWN_MS = 1500;

function isEscape(event) {
  return event.code === 'Escape' || event.key === 'Escape';
}

export function usePointerLock(controlsRef) {
  const [isLocked, setIsLocked] = useState(false);
  const [lockUnavailable, setLockUnavailable] = useState(false);
  const lastUnlockAt = useRef(0);

  const markFailure = useCallback(() => {
    if (window.performance.now() - lastUnlockAt.current > RELOCK_COOLDOWN_MS)
      setLockUnavailable(true);
  }, []);

  // Browsers whose requestPointerLock() returns no promise report failures only via this event.
  useEffect(() => {
    document.addEventListener('pointerlockerror', markFailure);
    return () => document.removeEventListener('pointerlockerror', markFailure);
  }, [markFailure]);

  // Leaving the page (or closing the 3D view) must give the mouse back.
  useEffect(
    () => () => {
      if (document.pointerLockElement) document.exitPointerLock();
    },
    []
  );

  // Safari sometimes keeps the lock on the first Esc: the keydown never reaches the page, only the keyup does,
  // and the pointer stays locked until a second Esc. If an Esc reaches us while our canvas still holds the
  // lock, release it ourselves. Chrome never passes Esc to the page while locked, so nothing changes there.
  useEffect(() => {
    if (!isLocked) return undefined;
    const onKey = (event) => {
      const element = controlsRef.current?.domElement;
      if (isEscape(event) && element && document.pointerLockElement === element) {
        document.exitPointerLock();
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
    };
  }, [isLocked, controlsRef]);

  const requestPointerLock = useCallback(() => {
    const element = controlsRef.current?.domElement;
    if (!element?.requestPointerLock) {
      setLockUnavailable(true);
      return;
    }
    try {
      element.requestPointerLock()?.catch?.(markFailure);
    } catch {
      markFailure();
    }
  }, [controlsRef, markFailure]);

  const exitPointerLock = useCallback(() => {
    if (controlsRef.current?.isLocked) controlsRef.current.unlock();
  }, [controlsRef]);

  const handleLock = useCallback(() => setIsLocked(true), []);
  const handleUnlock = useCallback(() => {
    lastUnlockAt.current = window.performance.now();
    setIsLocked(false);
  }, []);

  return {
    isLocked,
    lockUnavailable,
    requestPointerLock,
    exitPointerLock,
    handleLock,
    handleUnlock,
  };
}
