// Reports whether the device is touch-first, whether the screen is narrower than the breakpoint and whether the
// visitor asked the system for reduced motion.
import { useMediaQuery } from './useMediaQuery.js';
import { NARROW_SCREEN_PX } from '../../../config/gallerySettings.js';

const TOUCH_QUERY = '(hover: none) and (pointer: coarse)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
export const NARROW_QUERY = `(max-width: ${NARROW_SCREEN_PX - 1}px)`;

export function useDeviceProfile() {
  const isTouch = useMediaQuery(TOUCH_QUERY);
  const isNarrow = useMediaQuery(NARROW_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  return { isTouch, isNarrow, reducedMotion };
}
