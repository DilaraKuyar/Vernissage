// "Gezmeye başla" call-to-action that requests pointer lock to enter walking mode.
export default function StartWalkButton({ onStart }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-8 z-20 flex justify-center">
      <button
        type="button"
        onClick={onStart}
        className="pointer-events-auto bg-ink px-7 py-3 font-serif text-base tracking-wide text-cream shadow-xl transition hover:bg-ink/85"
      >
        Gezmeye başla
      </button>
    </div>
  );
}
