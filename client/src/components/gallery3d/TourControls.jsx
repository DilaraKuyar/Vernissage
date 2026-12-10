// "Rehberli tur" button: starts the guided tour, or stops it and shows the current stop while running.
export default function TourControls({ touring, currentIndex, total, disabled, onStart, onStop }) {
  if (touring) {
    return (
      <button
        type="button"
        onClick={onStop}
        className="border border-ink bg-ink px-4 py-2 text-xs tracking-wide text-cream shadow-md transition hover:bg-ink/85"
      >
        Turu durdur · {(currentIndex ?? 0) + 1}/{total}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onStart}
      disabled={disabled}
      className="border border-cream-dark bg-cream/95 px-4 py-2 text-xs tracking-wide text-ink shadow-md backdrop-blur transition hover:bg-cream-dark disabled:opacity-50"
    >
      Rehberli tur
    </button>
  );
}
