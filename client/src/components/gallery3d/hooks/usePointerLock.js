// Pointer-lock state for walking mode, with a fallback flag when the browser refuses pointer lock entirely.
import { useCallback, useEffect, useRef, useState } from 'react';

// Chrome rejects a new lock for about a second after the user pressed Esc; that is not a real failure.
const RELOCK_COOLDOWN_MS = 1500;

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
