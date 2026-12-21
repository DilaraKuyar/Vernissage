// Physical 3D Page-Turning Flipbook Reader.
// Grab the page corner/edge (mouse or touch) and physically drag it across the book:
// - Uses persistent window pointer listeners (never unmounts mid-drag!).
// - Tracks exact cursor X progress (0° -> -180°) AND vertical grab bias (bottom vs top corner tilt).
// - Visible paper dog-ear curl on bottom corners invites tactile grabbing.
// - Synthesizes realistic heavy art-book paper sound via Web Audio API.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playPageTurnSound, playPaperPeelSound } from '../../utils/pageTurnSound.js';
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

const FLIP_MS = 560;

export default function EditorialFlipbook({ publication, onClose }) {
  const spreads = useMemo(() => buildSpreads(publication?.pages || []), [publication?.pages]);
  const [index, setIndex] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hoverCorner, setHoverCorner] = useState(null); // 'right' | 'left' | null

  // { dir: 'next' | 'prev', to: number, progress: 0..1, tiltDeg: number, dragging: boolean, animateMs: number }
  const [turnState, setTurnState] = useState(null);
  const bookRef = useRef(null);
  const timerRef = useRef(null);
  const soundRef = useRef(soundEnabled);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const total = spreads.length;
  const current = spreads[index] || { left: null, right: null };
  const target = turnState ? spreads[turnState.to] : null;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const triggerSound = useCallback((kind) => {
    if (!soundRef.current) return;
    if (kind === 'peel') playPaperPeelSound();
    else playPageTurnSound();
  }, []);

  // Programmatic button / keyboard turn
  const turn = useCallback(
    (dir) => {
      if (turnState || total <= 1) return;
      const to = dir === 'next' ? index + 1 : index - 1;
      if (to < 0 || to >= total) return;

      triggerSound('turn');
      setTurnState({ dir, to, progress: 0, tiltDeg: 0, dragging: false, animateMs: FLIP_MS });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTurnState((old) => (old ? { ...old, progress: 1 } : null));
        });
      });

      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setIndex(to);
        setTurnState(null);
      }, FLIP_MS);
    },
    [turnState, index, total, triggerSound]
  );

  // Start physical corner/edge drag using reliable window-level pointer listeners
  function startDrag(dir, event) {
    if (turnState) return;
    const to = dir === 'next' ? index + 1 : index - 1;
    if (to < 0 || to >= total) return;

    const rect = bookRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;

    event.preventDefault();

    const startX = event.clientX;
    const startY = event.clientY;
    const startTime = Date.now();
    // Vertical bias (-1 top corner .. +1 bottom corner) gives subtle human hand tilt while peeling
    const normY = ((startY - rect.top) / rect.height) * 2 - 1;
    let movedPx = 0;
    let lastProgress = 0.04;

    triggerSound('peel');
    setHoverCorner(null);
    setTurnState({
      dir,
      to,
      progress: 0.04,
      tiltDeg: normY * 2.5,
      dragging: true,
      animateMs: 0,
    });

    function onMove(ev) {
      const dx = ev.clientX - startX;
      movedPx = Math.max(movedPx, Math.abs(dx));

      // Dragging from right edge across to left edge maps cleanly 0 -> 1
      const span = Math.max(140, rect.width * 0.78);
      const raw = dir === 'next' ? -dx / span : dx / span;
      lastProgress = Math.max(0.02, Math.min(0.99, raw));
      const dynamicTilt = normY * 3.2 * Math.sin(lastProgress * Math.PI);

      setTurnState({
        dir,
        to,
        progress: lastProgress,
        tiltDeg: dynamicTilt,
        dragging: true,
        animateMs: 0,
      });
    }

    function onEnd() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);

      const elapsed = Math.max(1, Date.now() - startTime);
      const isClick = movedPx < 10;
      const isQuickFlick = elapsed < 280 && lastProgress > 0.12;
      const shouldComplete = isClick || isQuickFlick || lastProgress >= 0.3;

      const remaining = shouldComplete ? 1 - lastProgress : lastProgress;
      const settleMs = Math.max(220, Math.round(FLIP_MS * Math.max(0.35, remaining)));

      if (shouldComplete) {
        triggerSound('turn');
      }

      setTurnState({
        dir,
        to,
        progress: shouldComplete ? 1 : 0,
        tiltDeg: 0,
        dragging: false,
        animateMs: settleMs,
      });

      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (shouldComplete) setIndex(to);
        setTurnState(null);
      }, settleMs);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  }

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'ArrowRight') turn('next');
      else if (e.key === 'ArrowLeft') turn('prev');
      else if (e.key === 'Escape' && onClose) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn, onClose]);

  if (total === 0) {
    return (
      <div className="py-16 text-center text-sm text-ink-soft">
        This publication has no pages yet.
      </div>
    );
  }

  const staticLeft = turnState?.dir === 'prev' ? target?.left : current.left;
  const staticRight = turnState?.dir === 'next' ? target?.right : current.right;
  const leafFront = turnState?.dir === 'next' ? current.right : target?.right;
  const leafBack = turnState?.dir === 'next' ? target?.left : current.left;

  const angleDeg = turnState
    ? turnState.dir === 'next'
      ? -turnState.progress * 180
      : -(1 - turnState.progress) * 180
    : 0;
  const bend = turnState ? Math.sin(turnState.progress * Math.PI) : 0;

  const spreadLabel =
    current.left && current.right
      ? `Pages ${current.left.number}–${current.right.number}`
      : current.right
        ? `Page ${current.right.number} (Cover)`
        : `Page ${current.left?.number ?? 1}`;

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Book Stage */}
      <div
        ref={bookRef}
        className="relative mx-auto w-full max-w-5xl touch-none select-none"
        style={{ perspective: '2400px' }}
      >
        {/* Open book with layered paper stack edge shadow */}
        <div className="relative grid grid-cols-2 overflow-visible rounded-md shadow-[0_30px_65px_-20px_rgba(20,18,16,0.48),0_4px_0_0_rgba(232,222,206,0.92),0_8px_0_0_rgba(216,204,185,0.72)]">
          {/* Left Page */}
          <div className="relative overflow-hidden rounded-l-md bg-[#ede6d9]">
            {staticLeft ? (
              <EditorialPageCanvas
                page={staticLeft.page}
                pageNumber={staticLeft.number}
                publication={publication}
              />
            ) : (
              <div className="flex size-full min-h-60 items-center justify-center bg-ink/8 text-xs tracking-[0.22em] text-ink-soft/60 uppercase">
                {publication?.issueNumber || 'Edition'}
              </div>
            )}

            {/* Spine shadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-linear-to-l from-ink/22 to-transparent"
            />

            {turnState && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-ink"
                style={{ opacity: bend * 0.16 }}
              />
            )}

            {/* Grabbable Left Edge & Corner */}
            {index > 0 && !turnState && (
              <div
                role="button"
                tabIndex={0}
                aria-label="Previous spread"
                onPointerDown={(e) => startDrag('prev', e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    turn('prev');
                  }
                }}
                onPointerEnter={() => setHoverCorner('left')}
                onPointerLeave={() => setHoverCorner(null)}
                className="absolute inset-y-0 left-0 z-10 w-[38%] cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-antique-gold"
              >
                {/* Always-visible delicate curled paper corner on bottom-left */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 left-0 block transition-all duration-300 ${
                    hoverCorner === 'left' ? 'size-16' : 'size-9'
                  }`}
                  style={{
                    background:
                      'linear-gradient(45deg, rgba(20,18,16,0.16) 0%, rgba(251,249,245,0.96) 46%, rgba(166,132,78,0.28) 50%, transparent 54%)',
                    boxShadow: '3px -3px 10px rgba(20,18,16,0.14)',
                  }}
                />
              </div>
            )}
          </div>

          {/* Right Page */}
          <div className="relative overflow-hidden rounded-r-md bg-[#ede6d9]">
            {staticRight ? (
              <EditorialPageCanvas
                page={staticRight.page}
                pageNumber={staticRight.number}
                publication={publication}
              />
            ) : (
              <div className="flex size-full min-h-60 items-center justify-center bg-ink/8 text-xs tracking-[0.22em] text-ink-soft/60 uppercase">
                End of Issue
              </div>
            )}

            {/* Spine shadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-linear-to-r from-ink/22 to-transparent"
            />

            {turnState && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-ink"
                style={{ opacity: bend * 0.16 }}
              />
            )}

            {/* Grabbable Right Edge & Corner */}
            {index < total - 1 && !turnState && (
              <div
                role="button"
                tabIndex={0}
                aria-label="Next spread"
                onPointerDown={(e) => startDrag('next', e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    turn('next');
                  }
                }}
                onPointerEnter={() => setHoverCorner('right')}
                onPointerLeave={() => setHoverCorner(null)}
                className="absolute inset-y-0 right-0 z-10 w-[38%] cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-antique-gold"
              >
                {/* Always-visible delicate curled paper corner on bottom-right */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute right-0 bottom-0 block transition-all duration-300 ${
                    hoverCorner === 'right' ? 'size-16' : 'size-9'
                  }`}
                  style={{
                    background:
                      'linear-gradient(315deg, rgba(20,18,16,0.16) 0%, rgba(251,249,245,0.96) 46%, rgba(166,132,78,0.28) 50%, transparent 54%)',
                    boxShadow: '-3px -3px 10px rgba(20,18,16,0.14)',
                  }}
                />
              </div>
            )}
          </div>

          {/* Physical 3D Turning Page Leaf */}
          {turnState && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-20 w-1/2 origin-left"
              style={{
                transformStyle: 'preserve-3d',
                transition: turnState.dragging
                  ? 'none'
                  : `transform ${turnState.animateMs}ms cubic-bezier(0.28, 0.78, 0.22, 1)`,
                transform: `rotateY(${angleDeg}deg) skewY(${turnState.tiltDeg}deg)`,
              }}
            >
              {/* Front Face (Right-side page) */}
              <div
                className="absolute inset-0 overflow-hidden rounded-r-md"
                style={{
                  backfaceVisibility: 'hidden',
                  boxShadow: `${-16 * bend}px 14px ${36 * bend + 10}px rgba(20,18,16,${0.2 + bend * 0.26})`,
                }}
              >
                {leafFront && (
                  <EditorialPageCanvas
                    page={leafFront.page}
                    pageNumber={leafFront.number}
                    publication={publication}
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `linear-gradient(90deg, rgba(20,18,16,${0.14 + bend * 0.16}) 0%, rgba(255,255,255,${bend * 0.18}) 24%, transparent 62%, rgba(20,18,16,${bend * 0.14}) 100%)`,
                  }}
                />
              </div>

              {/* Back Face (Left-side page revealed underneath) */}
              <div
                className="absolute inset-0 overflow-hidden rounded-l-md"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  boxShadow: `${16 * bend}px 14px ${36 * bend + 10}px rgba(20,18,16,${0.2 + bend * 0.26})`,
                }}
              >
                {leafBack && (
                  <EditorialPageCanvas
                    page={leafBack.page}
                    pageNumber={leafBack.number}
                    publication={publication}
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `linear-gradient(270deg, rgba(20,18,16,${0.14 + bend * 0.16}) 0%, rgba(255,255,255,${bend * 0.18}) 24%, transparent 62%, rgba(20,18,16,${bend * 0.14}) 100%)`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Flipbook Controls */}
      <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-4">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={index === 0 || Boolean(turnState)}
            onClick={() => turn('prev')}
          >
            ← Previous
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={index >= total - 1 || Boolean(turnState)}
            onClick={() => turn('next')}
          >
            Next →
          </Button>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-pressed={soundEnabled}
            className="ml-1 rounded-full border border-ink/20 px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink/40 hover:text-ink"
          >
            {soundEnabled ? 'Page sound: On' : 'Page sound: Off'}
          </button>
        </div>

        <p className="text-xs font-medium tracking-[0.16em] text-ink-soft uppercase">
          {spreadLabel} · Grab &amp; drag page corner
        </p>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Jump to spread">
          {spreads.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Spread ${i + 1}`}
              disabled={Boolean(turnState)}
              onClick={() => {
                if (i !== index) {
                  triggerSound('turn');
                  setIndex(i);
                }
              }}
              className={`h-2 rounded-full transition-all ${
                i === index ? 'w-6 bg-ink' : 'w-2 bg-ink/25 hover:bg-ink/50'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
