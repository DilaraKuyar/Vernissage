// Dev-only: three swatch buttons that switch the mock exhibition's roomTheme (white, dark, warm).
// Visitors never see this; in the app the theme is the curator's choice in the editor.
import { THEMES, THEME_KEYS } from '../config/galleryThemes.js';

export default function ThemeSwitcher({ value, onChange }) {
  return (
    <div
      className="flex items-center gap-1 border border-cream-dark bg-cream p-1"
      role="radiogroup"
      aria-label="Room theme"
    >
      {THEME_KEYS.map((key) => {
        const selected = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(key)}
            className={`flex items-center gap-2 px-2.5 py-1.5 text-xs transition ${
              selected ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-cream-dark'
            }`}
          >
            <span
              className="h-3 w-3 rounded-full border border-ink/30"
              style={{ background: THEMES[key].swatch }}
            />
            <span className="hidden sm:inline">{THEMES[key].label}</span>
          </button>
        );
      })}
    </div>
  );
}
