// Dismissible controls cheat-sheet (top-left on wide screens, bottom on phones).
const TEXTS = {
  pointerLock: 'WASD: walk · Mouse: look · Click/E: view artwork · Esc: exit',
  dragMouse: 'WASD: walk · Drag: look · Click/E: view artwork',
  touch: 'Drag: look around · Tap: view artwork',
};

export default function HelpCard({ variant, onClose }) {
  const text = TEXTS[variant];
  return (
    <div className="absolute right-4 bottom-4 left-4 z-20 border border-cream-dark bg-cream/95 px-4 py-3 shadow-md backdrop-blur sm:top-4 sm:right-auto sm:bottom-auto sm:max-w-sm">
      <div className="flex items-start gap-4">
        <div>
          <p className="font-serif text-sm text-ink">How to explore</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">{text}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close help"
          className="-mt-1 -mr-1 px-1 text-lg leading-none text-ink-soft hover:text-ink"
        >
          ×
        </button>
      </div>
    </div>
  );
}
