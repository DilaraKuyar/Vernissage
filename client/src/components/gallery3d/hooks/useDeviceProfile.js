// Reports whether the device is touch-first and whether the screen is narrower than the breakpoint.
import { useMediaQuery } from './useMediaQuery.js';
import { NARROW_SCREEN_PX } from '../../../config/gallerySettings.js';

const TOUCH_QUERY = '(hover: none) and (pointer: coarse)';
export const NARROW_QUERY = `(max-width: ${NARROW_SCREEN_PX - 1}px)`;

export function useDeviceProfile() {
  const isTouch = useMediaQuery(TOUCH_QUERY);
  const isNarrow = useMediaQuery(NARROW_QUERY);
  return { isTouch, isNarrow };
}
