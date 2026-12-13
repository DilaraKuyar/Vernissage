// Keyboard shortcuts in focus mode: left/right arrows browse artworks, Esc stops the tour or closes the panel.
import { useEffect } from 'react';
import { isTypingTarget } from '../utils/keyboard.js';

export function useFocusKeyboard({ enabled, touring, onPrevious, onNext, onStopTour, onClose }) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      if (isTypingTarget(event)) return;
      if (event.code === 'ArrowLeft') {
        event.preventDefault();
        onPrevious();
      } else if (event.code === 'ArrowRight') {
        event.preventDefault();
        onNext();
      } else if (event.code === 'Escape') {
        if (touring) onStopTour();
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, touring, onPrevious, onNext, onStopTour, onClose]);
}
