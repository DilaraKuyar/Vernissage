// Interactive 3D Page-Turning Flipbook Reader.
// Renders double-page magazine spreads with spine gutter shadow, paper-edge thickness,
// and real CSS 3D rotateY(-180deg) leaf-flip animation when turning forward or backward.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

const FLIP_MS = 640;

export default function EditorialFlipbook({ publication, onClose }) {
  const spreads = useMemo(() => buildSpreads(publication?.pages || []), [publication?.pages]);
  const [index, setIndex] = useState(0);
  // flip: { dir: 'next' | 'prev', from: number, to: number, active: boolean }
  const [flip, setFlip] = useState(null);
  const timerRef = useRef(null);

  const total = spreads.length;
  const current = spreads[index] || { left: null, right: null };
  const target = flip ? spreads[flip.to] : null;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const turn = useCallback(
    (dir) => {
      if (flip || total <= 1) return;
      const to = dir === 'next' ? index + 1 : index - 1;
      if (to < 0 || to >= total) return;

      // Start at 0deg, then trigger transition to ±180deg on next animation frame
      setFlip({ dir, from: index, to, active: false });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlip((old) => (old ? { ...old, active: true } : null));
        });
      });

      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setIndex(to);
        setFlip(null);
      }, FLIP_MS);
    },
    [flip, index, total]
  );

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

  // What sits statically underneath the turning leaf
  const staticLeft =
    flip?.dir === 'prev' ? target?.left : current.left;
  const staticRight =
    flip?.dir === 'next' ? target?.right : current.right;

  // Front and back faces of the turning leaf
  const leafFront = flip?.dir === 'next' ? current.right : target?.right;
  const leafBack = flip?.dir === 'next' ? target?.left : current.left;

  const spreadLabel =
    current.left && current.right
      ? `Pages ${current.left.number}–${current.right.number}`
      : current.right
        ? `Page ${current.right.number} (Cover)`
        : `Page ${current.left?.number ?? 1}`;

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Book Stage with 3D perspective */}
      <div
        className="relative mx-auto w-full max-w-5xl"
        style={{ perspective: '2400px' }}
      >
        <div className="relative grid grid-cols-2 overflow-visible rounded-lg shadow-[0_28px_65px_-20px_rgba(20,18,16,0.45)]">
          {/* Left Page Slot */}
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
            {/* Subtle spine shadow along right edge of left page */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-ink/18 to-transparent"
            />
            {index > 0 && !flip && (
              <button
                type="button"
                aria-label="Previous spread"
                onClick={() => turn('prev')}
                className="group absolute inset-y-0 left-0 w-1/4 cursor-w-resize focus-visible:outline-2 focus-visible:outline-antique-gold"
              >
                <span className="sr-only">Turn to previous page</span>
              </button>
            )}
          </div>

          {/* Right Page Slot */}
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
            {/* Subtle spine shadow along left edge of right page */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r from-ink/18 to-transparent"
            />
            {index < total - 1 && !flip && (
              <button
                type="button"
                aria-label="Next spread"
                onClick={() => turn('next')}
                className="group absolute inset-y-0 right-0 w-1/4 cursor-e-resize focus-visible:outline-2 focus-visible:outline-antique-gold"
              >
                <span className="sr-only">Turn to next page</span>
              </button>
            )}
          </div>

          {/* 3D Turning Page Leaf */}
          {flip && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-20 w-1/2 origin-left"
              style={{
                transformStyle: 'preserve-3d',
                transition: `transform ${FLIP_MS}ms cubic-bezier(0.45, 0.05, 0.25, 1)`,
                transform:
                  flip.dir === 'next'
                    ? flip.active
                      ? 'rotateY(-180deg)'
                      : 'rotateY(0deg)'
                    : flip.active
                      ? 'rotateY(0deg)'
                      : 'rotateY(-180deg)',
              }}
            >
              {/* Front Face (Right-side page) */}
              <div
                className="absolute inset-0 overflow-hidden rounded-r-md shadow-2xl"
                style={{ backfaceVisibility: 'hidden' }}
              >
                {leafFront && (
                  <EditorialPageCanvas
                    page={leafFront.page}
                    pageNumber={leafFront.number}
                    publication={publication}
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-ink/18 via-transparent to-ink/8" />
              </div>

              {/* Back Face (Left-side page of next spread) */}
              <div
                className="absolute inset-0 overflow-hidden rounded-l-md shadow-2xl"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                }}
              >
                {leafBack && (
                  <EditorialPageCanvas
                    page={leafBack.page}
                    pageNumber={leafBack.number}
                    publication={publication}
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-linear-to-l from-ink/18 via-transparent to-ink/8" />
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
            disabled={index === 0 || Boolean(flip)}
            onClick={() => turn('prev')}
          >
            ← Previous
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={index >= total - 1 || Boolean(flip)}
            onClick={() => turn('next')}
          >
            Next →
          </Button>
        </div>

        <p className="text-xs font-medium tracking-[0.18em] text-ink-soft uppercase">
          {spreadLabel} · {publication.pages.length} Total Pages
        </p>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Jump to spread">
          {spreads.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Spread ${i + 1}`}
              disabled={Boolean(flip)}
              onClick={() => setIndex(i)}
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
