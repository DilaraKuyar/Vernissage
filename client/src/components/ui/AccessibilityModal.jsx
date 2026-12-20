// Display & Accessibility modal: color vision daltonization filters, high contrast mode,
// text scaling, reduced motion, and artwork color-name descriptions.
import {
  COLOR_MODES,
  TEXT_SCALES,
  useAccessibility,
} from '../../context/AccessibilityContext.jsx';
import Modal from './Modal.jsx';

const SAMPLE_PIGMENTS = [
  { name: 'Cobalt', color: '#2b5ea7' },
  { name: 'Olive', color: '#5c7c47' },
  { name: 'Terracotta', color: '#b85038' },
  { name: 'Ochre', color: '#d4a23a' },
];

function ToggleRow({ id, label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-ink/10 pt-4">
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{description}</span>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold ${
          checked ? 'border-ink bg-ink' : 'border-ink/25 bg-sand'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block size-4 rounded-full bg-ivory shadow transition-transform ${
            checked ? 'translate-x-5.5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}

export default function AccessibilityModal({ open, onClose }) {
  const { settings, hasActiveSettings, updateSettings, resetSettings } = useAccessibility();

  return (
    <Modal open={open} onClose={onClose} title="Display & Accessibility">
      <div className="space-y-5">
        {/* Layer 1: Color Vision Assistance */}
        <fieldset>
          <legend className="text-xs font-medium tracking-[0.2em] text-ink-soft uppercase">
            Color vision mode
          </legend>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            Adjusts both 2D artworks and 3D gallery rooms in real time to improve color separation.
          </p>

          <div className="mt-3 space-y-1.5">
            {COLOR_MODES.map((mode) => {
              const active = settings.colorMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateSettings({ colorMode: mode.id })}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-antique-gold ${
                    active
                      ? 'border-ink bg-ink text-ivory'
                      : 'border-ink/15 bg-ivory text-ink hover:border-antique-gold hover:bg-sand/50'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium">{mode.label}</p>
                    <p className={`text-xs ${active ? 'text-ivory/80' : 'text-ink-soft'}`}>
                      {mode.detail}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full border ${
                      active ? 'border-ivory bg-ivory' : 'border-ink/30'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Live pigment reference strip so the user immediately sees the active filter */}
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-ink/10 bg-sand/40 px-3 py-2">
            <span className="text-[11px] font-medium text-ink-soft">Preview:</span>
            <div className="flex flex-1 gap-1.5">
              {SAMPLE_PIGMENTS.map((p) => (
                <span
                  key={p.name}
                  className="flex flex-1 items-center justify-center rounded-md py-1 text-[10px] font-medium text-ivory"
                  style={{ backgroundColor: p.color }}
                >
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        </fieldset>

        {/* Layer 2: Low Vision Controls */}
        <fieldset className="border-t border-ink/10 pt-4">
          <legend className="text-xs font-medium tracking-[0.2em] text-ink-soft uppercase">
            Text size
          </legend>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {TEXT_SCALES.map((scale) => {
              const active = settings.textScale === scale.id;
              return (
                <button
                  key={scale.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateSettings({ textScale: scale.id })}
                  className={`rounded-xl border px-3 py-2 text-center text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-antique-gold ${
                    active
                      ? 'border-ink bg-ink text-ivory'
                      : 'border-ink/15 bg-ivory text-ink hover:border-antique-gold hover:bg-sand/50'
                  }`}
                >
                  <span className="block">{scale.label}</span>
                  <span className={`text-[11px] ${active ? 'text-ivory/80' : 'text-ink-soft'}`}>
                    {scale.pct}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <ToggleRow
          id="a11y-high-contrast"
          label="High contrast (WCAG AAA)"
          description="Removes decorative stone backgrounds and sharpens text, borders, and focus outlines."
          checked={settings.highContrast}
          onChange={(highContrast) => updateSettings({ highContrast })}
        />

        <ToggleRow
          id="a11y-reduce-motion"
          label="Reduce motion"
          description="Turns off 3D walking head-bob, sparkles, smooth scrolling, and transition animations."
          checked={settings.reduceMotion}
          onChange={(reduceMotion) => updateSettings({ reduceMotion })}
        />

        {/* Layer 3: Museum Pigment Color Descriptions */}
        <ToggleRow
          id="a11y-color-descriptions"
          label="Artwork color descriptions"
          description="Names the dominant pigments in each artwork on detail pages and inside the 3D gallery panel."
          checked={settings.colorDescriptions}
          onChange={(colorDescriptions) => updateSettings({ colorDescriptions })}
        />

        {hasActiveSettings && (
          <div className="border-t border-ink/10 pt-4 text-right">
            <button
              type="button"
              onClick={resetSettings}
              className="text-xs font-medium text-ink-soft underline underline-offset-4 transition-colors hover:text-ink"
            >
              Reset all display settings
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
