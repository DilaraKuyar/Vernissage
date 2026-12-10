// Guided tour timer: after each camera glide plus a fixed pause, moves to the next artwork; ends after the last one.
import { useEffect } from 'react';
import { FOCUS_DURATION, TOUR_STOP_SECONDS } from '../../../config/gallerySettings.js';

export function useGuidedTour({ touring, focusedIndex, total, onAdvance, onFinish }) {
  useEffect(() => {
    if (!touring || focusedIndex === null) return undefined;
    const timer = setTimeout(
      () => {
        if (focusedIndex >= total - 1) onFinish();
        else onAdvance(focusedIndex + 1);
      },
      (FOCUS_DURATION + TOUR_STOP_SECONDS) * 1000
    );
    return () => clearTimeout(timer);
  }, [touring, focusedIndex, total, onAdvance, onFinish]);
}
