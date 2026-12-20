// Reports whether the device is touch-first, whether the screen is narrower than the breakpoint, whether the info
// panel is a bottom sheet (phones) and whether the visitor asked for reduced motion (OS or Vernissage Accessibility).
import { useAccessibility } from '../../../context/AccessibilityContext.jsx';
import { INFO_PANEL_SIDE_MIN_WIDTH, NARROW_SCREEN_PX } from '../../../config/gallerySettings.js';
import { useMediaQuery } from './useMediaQuery.js';

const TOUCH_QUERY = '(hover: none) and (pointer: coarse)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
// Same breakpoint as the info panel's Tailwind sm: classes (side panel from 640 px up).
const SIDE_PANEL_QUERY = `(min-width: ${INFO_PANEL_SIDE_MIN_WIDTH}px)`;
export const NARROW_QUERY = `(max-width: ${NARROW_SCREEN_PX - 1}px)`;

export function useDeviceProfile() {
  const isTouch = useMediaQuery(TOUCH_QUERY);
  const isNarrow = useMediaQuery(NARROW_QUERY);
  const sheetLayout = !useMediaQuery(SIDE_PANEL_QUERY);
  const osReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const { settings } = useAccessibility();
  const reducedMotion = osReducedMotion || settings.reduceMotion;
  return { isTouch, isNarrow, sheetLayout, reducedMotion };
}
