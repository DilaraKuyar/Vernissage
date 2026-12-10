// Closing card after a guided tour that played to the end: title, curator, artwork count and replay/explore/exit.
import { useEffect, useId, useRef } from 'react';

// onExit is optional (same as GalleryScene's prop); Esc or a click outside the card calls onClose.
export default function TourEndCard({
  title,
  curatorName,
  total,
  onReplay,
  onExplore,
  onExit,
  onClose,
}) {
  const headingId = useId();
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Close only when the press both starts and ends on the backdrop, so selecting text in the card is safe.
  const handleBackdropPointerDown = (event) => {
    pressedBackdrop.current = event.target === event.currentTarget;
  };
  const handleBackdropClick = (event) => {
    if (pressedBackdrop.current && event.target === event.currentTarget) onClose();
  };

  const secondaryButton =
    'border border-cream-dark px-5 py-2.5 text-xs tracking-wide text-ink transition hover:bg-cream-dark';

  return (
    // The backdrop also keeps clicks away from the canvas while the camera glides home.
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-ink/20 p-6 transition-opacity duration-700 starting:opacity-0"
      onPointerDown={handleBackdropPointerDown}
      onClick={handleBackdropClick}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="w-full max-w-md border border-cream-dark bg-cream px-6 py-8 text-center shadow-2xl sm:px-10 sm:py-10"
      >
        <h2 id={headingId} className="text-[11px] tracking-[0.35em] text-ink-soft uppercase">
          End of the tour
        </h2>
        <div className="mx-auto my-5 h-px w-16 bg-brass" />
        <p className="font-serif text-2xl leading-snug break-words text-ink sm:text-3xl">{title}</p>
        {curatorName && (
          <p className="mt-2 font-serif text-lg text-ink-soft italic">Curated by {curatorName}</p>
        )}
        <p className="mt-6 text-sm text-ink-soft">
          You've seen {total} {total === 1 ? 'artwork' : 'artworks'}
        </p>

        <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button type="button" onClick={onReplay} className={secondaryButton}>
            Replay tour
          </button>
          <button
            type="button"
            onClick={onExplore}
            autoFocus
            className="bg-ink px-5 py-2.5 text-xs tracking-wide text-cream transition hover:bg-ink/85"
          >
            Explore freely
          </button>
          {onExit && (
            <button type="button" onClick={onExit} className={secondaryButton}>
              Exit room
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
