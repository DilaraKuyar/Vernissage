// Dismissible controls cheat-sheet (top-left on wide screens, bottom on phones).
const TEXTS = {
  pointerLock: 'WASD: yürü · Fare: bak · Tık/E: esere yaklaş · Esc: çık',
  dragMouse: 'WASD: yürü · Sürükle: bak · Tık/E: esere yaklaş',
  touch: 'Sürükle: etrafa bak · Dokun: esere yaklaş',
};

export default function HelpCard({ variant, onClose }) {
  const text = TEXTS[variant];
  return (
    <div className="absolute right-4 bottom-4 left-4 z-20 border border-cream-dark bg-cream/95 px-4 py-3 shadow-md backdrop-blur sm:top-4 sm:right-auto sm:bottom-auto sm:max-w-sm">
      <div className="flex items-start gap-4">
        <div>
          <p className="font-serif text-sm text-ink">Nasıl gezilir?</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">{text}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Yardım kartını kapat"
          className="-mt-1 -mr-1 px-1 text-lg leading-none text-ink-soft hover:text-ink"
        >
          ×
        </button>
      </div>
    </div>
  );
}
