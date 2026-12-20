// Global accessibility state (color vision daltonization filters, WCAG AAA high contrast, text
// scaling, reduced motion, and artwork color-name descriptions) persisted safely in localStorage.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const A11Y_STORAGE_KEY = 'vernissage-a11y';

export const COLOR_MODES = [
  { id: 'none', label: 'Standard', detail: 'Original museum colors' },
  {
    id: 'protanopia',
    label: 'Protanopia',
    detail: 'Red-weakness contrast shift (separates reds from greens)',
  },
  {
    id: 'deuteranopia',
    label: 'Deuteranopia',
    detail: 'Green-weakness contrast shift (separates greens from reds)',
  },
  {
    id: 'tritanopia',
    label: 'Tritanopia',
    detail: 'Blue-yellow contrast shift (separates blues from yellows)',
  },
  {
    id: 'achromatopsia',
    label: 'Monochrome Clarity',
    detail: 'High-clarity luminance view for tonal reading',
  },
];

export const TEXT_SCALES = [
  { id: 'normal', label: 'Default', pct: '100%' },
  { id: 'large', label: 'Large', pct: '112%' },
  { id: 'xlarge', label: 'Extra Large', pct: '125%' },
];

export const DEFAULT_A11Y = {
  colorMode: 'none',
  highContrast: false,
  textScale: 'normal',
  reduceMotion: false,
  colorDescriptions: false,
};

const VALID_COLOR_MODES = new Set(COLOR_MODES.map((m) => m.id));
const VALID_TEXT_SCALES = new Set(TEXT_SCALES.map((s) => s.id));

function readStoredSettings() {
  try {
    const raw = localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return DEFAULT_A11Y;
    const parsed = JSON.parse(raw);
    return {
      colorMode: VALID_COLOR_MODES.has(parsed.colorMode) ? parsed.colorMode : 'none',
      highContrast: Boolean(parsed.highContrast),
      textScale: VALID_TEXT_SCALES.has(parsed.textScale) ? parsed.textScale : 'normal',
      reduceMotion: Boolean(parsed.reduceMotion),
      colorDescriptions: Boolean(parsed.colorDescriptions),
    };
  } catch {
    return DEFAULT_A11Y;
  }
}

export const AccessibilityContext = createContext({
  settings: DEFAULT_A11Y,
  hasActiveSettings: false,
  updateSettings: () => {},
  resetSettings: () => {},
});

// Hidden SVG filter definitions for real-time Daltonization across both 2D images and 3D WebGL Canvas.
function ColorVisionFilters() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none fixed top-0 left-0 size-0 overflow-hidden"
    >
      <defs>
        {/* Protanopia assistive daltonization: shifts lost red channel energy into green/blue contrast */}
        <filter id="cvd-protanopia" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="
              0.78  0.22  0     0 0
              0.24  0.76  0     0 0
              0.42 -0.42  1.00  0 0
              0     0     0     1 0"
          />
        </filter>

        {/* Deuteranopia assistive daltonization: separates reds toward warm amber and greens toward blue */}
        <filter id="cvd-deuteranopia" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="
              1.12 -0.12  0     0 0
              0.14  0.86  0     0 0
             -0.38  0.38  1.00  0 0
              0     0     0     1 0"
          />
        </filter>

        {/* Tritanopia assistive daltonization: shifts blue-yellow confusion into red-cyan contrast */}
        <filter id="cvd-tritanopia" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="
              1.05 -0.25  0.20  0 0
              0     0.92  0.08  0 0
              0     0.32  0.68  0 0
              0     0     0     1 0"
          />
        </filter>

        {/* High-clarity perceptual luminance monochrome */}
        <filter id="cvd-achromatopsia" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="
              0.30  0.59  0.11  0 0
              0.30  0.59  0.11  0 0
              0.30  0.59  0.11  0 0
              0     0     0     1 0"
          />
        </filter>
      </defs>
    </svg>
  );
}

export function AccessibilityProvider({ children }) {
  const [settings, setSettings] = useState(readStoredSettings);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.colorMode !== 'none') root.dataset.colorMode = settings.colorMode;
    else delete root.dataset.colorMode;

    if (settings.highContrast) root.dataset.highContrast = 'true';
    else delete root.dataset.highContrast;

    if (settings.textScale !== 'normal') root.dataset.textScale = settings.textScale;
    else delete root.dataset.textScale;

    if (settings.reduceMotion) root.dataset.reduceMotion = 'true';
    else delete root.dataset.reduceMotion;

    try {
      localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors in restricted private windows
    }
  }, [settings]);

  const updateSettings = useCallback((patch) => {
    setSettings((old) => {
      const next = { ...old, ...patch };
      // Turning on a color vision filter also enables artwork color descriptions automatically
      if (patch.colorMode && patch.colorMode !== 'none' && old.colorMode === 'none') {
        next.colorDescriptions = true;
      }
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_A11Y);
  }, []);

  const hasActiveSettings =
    settings.colorMode !== 'none' ||
    settings.highContrast ||
    settings.textScale !== 'normal' ||
    settings.reduceMotion ||
    settings.colorDescriptions;

  const value = useMemo(
    () => ({ settings, hasActiveSettings, updateSettings, resetSettings }),
    [settings, hasActiveSettings, updateSettings, resetSettings]
  );

  return (
    <AccessibilityContext value={value}>
      <ColorVisionFilters />
      {children}
    </AccessibilityContext>
  );
}

export function useAccessibility() {
  return useContext(AccessibilityContext);
}
