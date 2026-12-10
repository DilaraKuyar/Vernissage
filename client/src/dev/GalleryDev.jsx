// Dev-only entry for /gallery-dev.html: renders GalleryScene and ListView with mock exhibitions until the
// backend is ready, plus a toolbar to pick a sample (edge cases), switch the room theme and the 3D / list view.
// Not part of the production build.
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './dev.css';
import { GalleryScene, useCanRender3D } from '../components/gallery3d/index.js';
import ListView from '../components/exhibitions/ListView.jsx';
import ThemeSwitcher from './ThemeSwitcher.jsx';
import { MOCK_VARIANTS } from './mockExhibition.js';

const VIEWS = [
  { key: '3d', label: '3D' },
  { key: 'list', label: 'List' },
];

function ViewToggle({ value, onChange }) {
  return (
    <div className="flex border border-cream-dark bg-cream p-1" role="radiogroup" aria-label="View">
      {VIEWS.map((view) => (
        <button
          key={view.key}
          type="button"
          role="radio"
          aria-checked={view.key === value}
          onClick={() => onChange(view.key)}
          className={`px-3 py-1.5 text-xs transition ${
            view.key === value ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-cream-dark'
          }`}
        >
          {view.label}
        </button>
      ))}
    </div>
  );
}

function SamplePicker({ value, onChange }) {
  return (
    <label className="flex items-center gap-2 text-xs text-ink-soft">
      Sample
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="border border-cream-dark bg-cream px-2 py-1.5 text-xs text-ink"
      >
        {MOCK_VARIANTS.map((variant) => (
          <option key={variant.key} value={variant.key}>
            {variant.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function GalleryDev() {
  const canRender3D = useCanRender3D();
  const [variantKey, setVariantKey] = useState(MOCK_VARIANTS[0].key);
  const [roomTheme, setRoomTheme] = useState(MOCK_VARIANTS[0].exhibition.roomTheme);
  const [chosenView, setChosenView] = useState(null); // null = follow useCanRender3D, like the real page will
  const view = chosenView ?? (canRender3D ? '3d' : 'list');

  const variant = MOCK_VARIANTS.find((item) => item.key === variantKey) ?? MOCK_VARIANTS[0];
  // The theme picker overrides the sample's roomTheme, as if the curator had picked another theme.
  const exhibition = useMemo(() => ({ ...variant.exhibition, roomTheme }), [variant, roomTheme]);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-cream-dark bg-cream px-4 py-2">
        <p className="font-serif text-lg text-ink">3D room · dev</p>
        <span className="text-xs text-ink-soft">useCanRender3D: {String(canRender3D)}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SamplePicker value={variantKey} onChange={setVariantKey} />
          {/* The theme only changes the 3D room, so the picker is hidden in the list view. */}
          {view === '3d' && <ThemeSwitcher value={roomTheme} onChange={setRoomTheme} />}
          <ViewToggle value={view} onChange={setChosenView} />
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        {view === '3d' ? (
          // key: every sample opens in a fresh room (no focus or tour left over from the previous one).
          <GalleryScene
            key={variantKey}
            exhibition={exhibition}
            onExit={() => setChosenView('list')}
          />
        ) : (
          <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto max-w-5xl">
              <h1 className="font-serif text-3xl text-ink">{exhibition.title}</h1>
              <p className="mt-2 mb-6 max-w-2xl text-sm leading-relaxed text-ink-soft">
                {exhibition.description}
              </p>
              <ListView exhibition={exhibition} onOpen3D={() => setChosenView('3d')} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// Vite's hot reload can run this file again; reuse the first React root instead of creating a second one.
const root = import.meta.hot?.data.root ?? createRoot(document.getElementById('root'));
if (import.meta.hot) import.meta.hot.data.root = root;

root.render(
  <StrictMode>
    <GalleryDev />
  </StrictMode>
);
