// Dialog shown over the page; it closes with Esc, the close button or a click outside the box.
// fullScreen: the content fills the whole screen with no frame or close button of its own (the content brings
// its own way out, e.g. the 3D room's "Exit room"); Esc still closes it. The title is then for screen readers.
// Closing gives the focus back to what had it before (usually the button that opened the dialog). If that
// is gone (for example the row of a deleted item), it goes to returnFocusRef when given, else to <main>.
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({
  open,
  onClose,
  title,
  children,
  className = '',
  fullScreen = false,
  returnFocusRef,
}) {
  const titleId = useId();
  const panelRef = useRef(null);
  const pressStartedOutside = useRef(false);

  // Keep the latest onClose without re-running the effect below on every render
  const onCloseRef = useRef(onClose);
  const returnFocusRefRef = useRef(returnFocusRef);
  useEffect(() => {
    onCloseRef.current = onClose;
    returnFocusRefRef.current = returnFocusRef;
  });

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    panelRef.current?.focus();

    // Stop the page behind the dialog from scrolling
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current?.();
      }
    }
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = oldOverflow;
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus?.();
        return;
      }
      // The opener was removed while the dialog was open: keep the focus inside the page
      const fallback = returnFocusRefRef.current?.current ?? document.querySelector('main');
      if (!fallback?.isConnected) return;
      if (!fallback.hasAttribute('tabindex') && fallback.tabIndex < 0) {
        fallback.setAttribute('tabindex', '-1');
      }
      fallback.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  // Close only when the click both started and ended on the dark backdrop, so selecting text
  // inside the box and releasing the mouse outside does not close it
  function handleBackdropPointerDown(event) {
    pressStartedOutside.current = event.target === event.currentTarget;
  }
  function handleBackdropClick(event) {
    if (pressStartedOutside.current && event.target === event.currentTarget) onClose?.();
  }

  if (fullScreen) {
    return createPortal(
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`fixed inset-0 z-50 h-dvh w-full bg-ink outline-none ${className}`}
      >
        {title && (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        )}
        {children}
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onPointerDown={handleBackdropPointerDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-cream p-6 shadow-xl outline-none ${className}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          {title && (
            <h2 id={titleId} className="font-serif text-2xl text-ink">
              {title}
            </h2>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-m-2 ml-auto rounded-full p-2 text-ink-soft hover:bg-cream-dark hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
