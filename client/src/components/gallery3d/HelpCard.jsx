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
      <div className="flex items-start gap-3">
        {/* flex-1: the text takes the free width, so the close button always sits in the top-right corner. */}
        <div className="min-w-0 flex-1">
          <p className="font-serif text-sm text-ink">How to explore</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">{text}</p>
        </div>
        {/* 44 x 44 px touch area; the negative margins pull it into the card's padding so the × stays small
            and in the corner. */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close help"
          className="-mt-4 -mr-4 flex size-11 shrink-0 items-center justify-center text-lg leading-none text-ink-soft hover:text-ink"
        >
          ×
        </button>
      </div>
    </div>
  );
}
