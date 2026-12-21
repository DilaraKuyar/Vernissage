// Real Physical Page-Curl Book Reader & Live Studio Stage powered by StPageFlip (page-flip).
// - Grab and drag any corner (top-right, bottom-right, top-left, bottom-left) with mouse OR mobile touch.
// - True diagonal paper curl, visible backside curling over, and next page revealed underneath.
// - Automatic portrait single-page touch mode on mobile screens.
// - Plays a realistic paper rustle sound when a page is successfully turned, with an audio toggle.
// - Supports live editing via React portals without remounting or losing the current spread.
import { PageFlip } from 'page-flip';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { paginatePagesForReading } from '../../utils/editorialPagination.js';
import { pageAspectRatio } from '../../utils/editorialTemplates.js';
import { playPageTurnSound } from '../../utils/pageTurnSound.js';
import Button from '../ui/Button.jsx';
import EditorialPageCanvas from './EditorialPageCanvas.jsx';

// Groups flat pages into book spreads: [null, Cover], [p2, p3], [p4, p5], ..., [last, null]
export function buildSpreads(pages = []) {
  if (pages.length === 0) return [];
  const spreads = [{ left: null, right: { page: pages[0], number: 1 } }];
  for (let i = 1; i < pages.length; i += 2) {
    spreads.push({
      left: { page: pages[i], number: i + 1 },
      right: pages[i + 1] ? { page: pages[i + 1], number: i + 2 } : null,
    });
  }
  return spreads;
}

function spreadIndexForPage(pageIndex, spreadCount) {
  if (spreadCount <= 0) return 0;
  if (pageIndex <= 0) return 0;
  return Math.min(spreadCount - 1, Math.floor((pageIndex + 1) / 2));
}

export default function EditorialFlipbook({
  publication,
  onClose,
  paginate = true,
  activePageIndex,
  onActivePageChange,
  showPrintGuides = false,
  onActiveOverflowChange,
  maxWidthClass = 'max-w-5xl',
}) {
  const pages = useMemo(() => {
    const raw = publication?.pages || [];
    return paginate ? paginatePagesForReading(raw, publication) : raw;
  }, [publication, paginate]);

  const spreads = useMemo(() => buildSpreads(pages), [pages]);

  const [currentPage, setCurrentPage] = useState(() =>
    Math.max(0, Math.min(activePageIndex ?? 0, Math.max(0, pages.length - 1)))
  );
  const [orientation, setOrientation] = useState('landscape');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [slots, setSlots] = useState([]);

  const hostRef = useRef(null);
  const pageFlipRef = useRef(null);
  const lastPageRef = useRef(currentPage);
  const soundRef = useRef(soundEnabled);
  const onActivePageChangeRef = useRef(onActivePageChange);
  const orientationRef = useRef(orientation);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    onActivePageChangeRef.current = onActivePageChange;
  }, [onActivePageChange]);

  useEffect(() => {
    orientationRef.current = orientation;
  }, [orientation]);

  const ratio = pageAspectRatio(publication?.printSpec?.pageSize);
  const pageCount = pages.length;
  // Re-initialize StPageFlip ONLY when page count/order/IDs or trim aspect ratio changes —
  // NEVER while editing copy, layout, colors, or guides on existing pages!
  const structureKey = useMemo(
    () => pages.map((p, idx) => p?.id || String(idx)).join('|'),
    [pages]
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host || pageCount === 0) {
      setSlots([]);
      return undefined;
    }

    host.innerHTML = '';
    const mountEl = document.createElement('div');
    mountEl.className = 'w-full';
    host.appendChild(mountEl);

    const createdSlots = Array.from({ length: pageCount }, (_, idx) => {
      const slot = document.createElement('div');
      slot.className = 'vernissage-flip-page';
      slot.dataset.density = 'soft';
      slot.dataset.pageIndex = String(idx);
      return slot;
    });

    setSlots(createdSlots);

    const startIdx = Math.max(0, Math.min(lastPageRef.current, pageCount - 1));
    const baseWidth = 440;
    const baseHeight = Math.round(baseWidth / ratio);
    const minWidth = 240;
    const maxWidth = 540;
    const minHeight = Math.round(minWidth / ratio);
    const maxHeight = Math.round(maxWidth / ratio);

    let pf = null;
    let initialized = false;
    lastPageRef.current = startIdx;
    setCurrentPage(startIdx);

    try {
      pf = new PageFlip(mountEl, {
        startPage: startIdx,
        width: baseWidth,
        height: baseHeight,
        size: 'stretch',
        minWidth,
        maxWidth,
        minHeight,
        maxHeight,
        drawShadow: true,
        maxShadowOpacity: 0.45,
        flippingTime: 760,
        usePortrait: true,
        startZIndex: 1,
        autoSize: true,
        showCover: true,
        mobileScrollSupport: true,
        swipeDistance: 28,
        clickEventForward: true,
        useMouseEvents: true,
        showPageCorners: true,
        disableFlipByClick: false,
      });

      pf.on('init', (e) => {
        initialized = true;
        if (e?.data?.mode) setOrientation(e.data.mode);
      });

      pf.on('changeOrientation', (e) => {
        if (e?.data) setOrientation(e.data);
      });

      // Fires ONLY when a page successfully finishes turning (never on canceled corner drags)
      pf.on('flip', (e) => {
        const nextIdx = Number(e?.data) || 0;
        if (initialized && nextIdx !== lastPageRef.current && soundRef.current) {
          playPageTurnSound();
        }
        lastPageRef.current = nextIdx;
        setCurrentPage(nextIdx);
        if (initialized) {
          onActivePageChangeRef.current?.(nextIdx);
        }
      });

      pf.loadFromHTML(createdSlots);

      // Keep Cover and Back Cover as soft flexible magazine paper so grabbing their corners
      // creates the real curved diagonal fold instead of a stiff cardboard slab.
      if (createdSlots.length > 0) {
        pf.getPage(0)?.setDensity('soft');
        pf.getPage(createdSlots.length - 1)?.setDensity('soft');
        pf.update();
      }

      pageFlipRef.current = pf;
    } catch {
      // Headless / minimal DOM fallback (e.g. jsdom unit tests)
      pageFlipRef.current = null;
    }

    return () => {
      pageFlipRef.current = null;
      if (pf) {
        try {
          const renderer = pf.getRender?.();
          if (renderer) {
            renderer.render = () => {};
            renderer.drawFrame = () => {};
          }
          pf.destroy();
        } catch {
          // Ignore teardown errors when DOM is already detached
        }
      }
      host.innerHTML = '';
      setSlots([]);
    };
  }, [structureKey, pageCount, ratio]);

  // Sync external page selection (e.g. clicking a page in Studio's Left Rail) into StPageFlip
  useEffect(() => {
    if (typeof activePageIndex !== 'number' || pageCount === 0) return;
    const clamped = Math.max(0, Math.min(activePageIndex, pageCount - 1));
    const pf = pageFlipRef.current;

    if (!pf) {
      if (clamped !== lastPageRef.current) {
        lastPageRef.current = clamped;
        setCurrentPage(clamped);
      }
      return;
    }

    // In landscape mode, two pages share one spread; only flip if target is on a different spread
    const currentSpread = spreadIndexForPage(lastPageRef.current, spreads.length);
    const targetSpread = spreadIndexForPage(clamped, spreads.length);
    const needsMove =
      orientationRef.current === 'portrait'
        ? clamped !== lastPageRef.current
        : targetSpread !== currentSpread;

    if (needsMove) {
      try {
        pf.flip(clamped, 'bottom');
      } catch {
        try {
          pf.turnToPage(clamped);
        } catch {
          // ignore
        }
      }
    }
  }, [activePageIndex, pageCount, spreads.length]);

  const flipNext = useCallback(() => {
    const pf = pageFlipRef.current;
    if (pf) {
      try {
        pf.flipNext('bottom');
        return;
      } catch {
        // fallback below
      }
    }
    setCurrentPage((p) => {
      const next = Math.min(pageCount - 1, p + 1);
      if (next !== p) {
        if (soundRef.current) playPageTurnSound();
        lastPageRef.current = next;
        onActivePageChangeRef.current?.(next);
      }
      return next;
    });
  }, [pageCount]);

  const flipPrev = useCallback(() => {
    const pf = pageFlipRef.current;
    if (pf) {
      try {
        pf.flipPrev('bottom');
        return;
      } catch {
        // fallback below
      }
    }
    setCurrentPage((p) => {
      const prev = Math.max(0, p - 1);
      if (prev !== p) {
        if (soundRef.current) playPageTurnSound();
        lastPageRef.current = prev;
        onActivePageChangeRef.current?.(prev);
      }
      return prev;
    });
  }, []);

  const flipToSpread = useCallback(
    (spreadIdx) => {
      const spread = spreads[spreadIdx];
      if (!spread) return;
      const targetPageIndex = spread.left
        ? spread.left.number - 1
        : (spread.right?.number ?? 1) - 1;
      const pf = pageFlipRef.current;
      if (pf) {
        try {
          pf.flip(targetPageIndex, 'bottom');
          return;
        } catch {
          // fallback below
        }
      }
      if (targetPageIndex !== currentPage && soundRef.current) playPageTurnSound();
      lastPageRef.current = targetPageIndex;
      setCurrentPage(targetPageIndex);
      onActivePageChangeRef.current?.(targetPageIndex);
    },
    [spreads, currentPage]
  );

  useEffect(() => {
    function onKey(e) {
      const tag = e.target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        e.target?.isContentEditable
      ) {
        return;
      }
      if (e.key === 'ArrowRight') flipNext();
      else if (e.key === 'ArrowLeft') flipPrev();
      else if (e.key === 'Escape' && onClose) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipNext, flipPrev, onClose]);

  if (pageCount === 0) {
    return (
      <div className="py-16 text-center text-sm text-ink-soft">
        This publication has no pages yet.
      </div>
    );
  }

  const activeSpreadIdx = spreadIndexForPage(currentPage, spreads.length);
  const activeSpread = spreads[activeSpreadIdx] || spreads[0];
  const editedPageIdx = typeof activePageIndex === 'number' ? activePageIndex : currentPage;

  const isAtStart = currentPage === 0;
  const isAtEnd =
    orientation === 'portrait'
      ? currentPage >= pageCount - 1
      : activeSpreadIdx >= spreads.length - 1;

  const spreadLabel =
    orientation === 'portrait'
      ? currentPage === 0
        ? `Page 1 (Cover) of ${pageCount}`
        : `Page ${currentPage + 1} of ${pageCount}`
      : activeSpread?.left && activeSpread?.right
        ? `Pages ${activeSpread.left.number}–${activeSpread.right.number} of ${pageCount}`
        : activeSpread?.right
          ? `Page ${activeSpread.right.number} (Cover)`
          : `Page ${activeSpread?.left?.number ?? pageCount} of ${pageCount}`;

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {/* Real Physical Page-Curl Stage */}
      <div className={`relative mx-auto w-full px-1 py-1 sm:px-2 ${maxWidthClass}`}>
        <div
          ref={hostRef}
          className="mx-auto w-full drop-shadow-[0_24px_42px_rgba(20,18,16,0.32)]"
        />
      </div>

      {/* Portal live React EditorialPageCanvas pages directly into StPageFlip's page nodes */}
      {slots.length === pages.length &&
        pages.map((page, idx) =>
          createPortal(
            <EditorialPageCanvas
              key={page.id || idx}
              page={page}
              pageNumber={idx + 1}
              publication={publication}
              showPrintGuides={showPrintGuides}
              visibilityKey={currentPage}
              onOverflowChange={idx === editedPageIdx ? onActiveOverflowChange : undefined}
              className="h-full w-full"
            />,
            slots[idx],
            page.id || String(idx)
          )
        )}

      {/* Flipbook Controls */}
      <div
        className={`flex w-full flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3.5 ${maxWidthClass}`}
      >
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" disabled={isAtStart} onClick={flipPrev}>
            ← Previous
          </Button>
          <Button variant="secondary" size="sm" disabled={isAtEnd} onClick={flipNext}>
            Next →
          </Button>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-pressed={soundEnabled}
            className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-ink/20 px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink/40 hover:text-ink"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="size-3.5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3v-5Z"
              />
              {soundEnabled ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 7.2a4.2 4.2 0 0 1 0 5.6M15.8 5a7.2 7.2 0 0 1 0 10"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 7.5 17 11m0-3.5L13.5 11"
                />
              )}
            </svg>
            {soundEnabled ? 'Page sound: On' : 'Page sound: Off'}
          </button>
        </div>

        <p className="text-xs font-medium tracking-[0.14em] text-ink-soft uppercase">
          {spreadLabel} · Drag any corner
        </p>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Jump to spread">
          {spreads.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === activeSpreadIdx}
              aria-label={`Spread ${i + 1}`}
              onClick={() => flipToSpread(i)}
              className={`h-2 rounded-full transition-all ${
                i === activeSpreadIdx ? 'w-6 bg-ink' : 'w-2 bg-ink/25 hover:bg-ink/50'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
