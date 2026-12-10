// One reaction button (icon, count, label): pops with an ink "+1" when this visitor reacts, flashes brass with a
// brass "+1" when another visitor's reaction arrives, and gives one soft sheen when the panel opens.
import { useCallback, useEffect, useRef, useState } from 'react';

const BRASS_RGB = '160, 125, 69'; // theme brass (#a07d45) for rgba() keyframes
const SHEEN_DELAY_MS = 350; // let the panel appear first
const SHEEN_STAGGER_MS = 120; // the three buttons shine one after another

// A "+N" that rises from the count and fades; tone 'mine' (plain ink) or 'visitor' (brass tag).
function FloatingPlus({ id, amount, tone, still, onDone }) {
  const ref = useRef(null);
  useEffect(() => {
    const keyframes = still
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }]
      : [
          { opacity: 0, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(-6px)', offset: 0.25 },
          { opacity: 0, transform: 'translateY(-30px)' },
        ];
    const animation = ref.current.animate(keyframes, {
      duration: 1100,
      easing: 'ease-out',
      fill: 'forwards',
    });
    animation.onfinish = () => onDone(id);
    return () => animation.cancel();
  }, [id, still, onDone]);

  const look = tone === 'visitor' ? 'border border-brass/50 bg-cream px-1 text-brass' : 'text-ink';
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute top-1 right-1.5 text-xs font-semibold tabular-nums opacity-0 ${look}`}
    >
      +{amount}
    </span>
  );
}

// interactive: the page passed onReact; pending: a click on this artwork is being saved (clicks are ignored).
// index: position in the row (staggers the opening sheen); liveId/liveAmount: the latest refresh event and how
// much it raised this count (0 = not this one); reducedMotion: no pop, sheen, lift or rising "+1".
export default function ReactionButton({
  type,
  label,
  Icon,
  count,
  pressed,
  interactive,
  pending,
  onReact,
  index,
  liveId,
  liveAmount,
  reducedMotion,
}) {
  const buttonRef = useRef(null);
  const iconRef = useRef(null);
  const sheenRef = useRef(null);
  const nextFloatId = useRef(0);
  const seenLiveId = useRef(liveId); // events from before this artwork was shown are not replayed
  const [floats, setFloats] = useState([]);

  const addFloat = useCallback((amount, tone) => {
    nextFloatId.current += 1;
    const id = nextFloatId.current;
    setFloats((list) => [...list, { id, amount, tone }]);
  }, []);
  const removeFloat = useCallback((id) => {
    setFloats((list) => list.filter((item) => item.id !== id));
  }, []);

  // One soft sheen and glow when the panel shows this artwork (the parent remounts per artwork, tour included).
  useEffect(() => {
    if (!interactive || reducedMotion) return undefined;
    const timing = { duration: 1000, delay: SHEEN_DELAY_MS + index * SHEEN_STAGGER_MS };
    const sheen = sheenRef.current.animate(
      [
        { transform: 'translateX(0)', opacity: 0 },
        { opacity: 1, offset: 0.3 },
        { transform: 'translateX(300%)', opacity: 0 },
      ],
      { ...timing, easing: 'ease-in-out' }
    );
    const glow = buttonRef.current.animate(
      [
        { boxShadow: `0 0 0 0 rgba(${BRASS_RGB}, 0)` },
        { boxShadow: `0 0 14px 1px rgba(${BRASS_RGB}, 0.35)`, offset: 0.45 },
        { boxShadow: `0 0 0 0 rgba(${BRASS_RGB}, 0)` },
      ],
      { ...timing, easing: 'ease-out' }
    );
    return () => {
      sheen.cancel();
      glow.cancel();
    };
    // Only on mount: a later change of these props must not replay the opening sheen.
  }, []);

  // Another visitor's reaction arrived with a refresh: brass ring and a brass "+N", no pop.
  useEffect(() => {
    if (liveId === seenLiveId.current) return;
    seenLiveId.current = liveId;
    if (!liveAmount) return;
    addFloat(liveAmount, 'visitor');
    const ring = reducedMotion
      ? [
          { boxShadow: `0 0 0 2px rgba(${BRASS_RGB}, 0.9)` },
          { boxShadow: `0 0 0 2px rgba(${BRASS_RGB}, 0)` },
        ]
      : [
          { boxShadow: `0 0 0 0 rgba(${BRASS_RGB}, 0.7)` },
          { boxShadow: `0 0 0 7px rgba(${BRASS_RGB}, 0)` },
        ];
    buttonRef.current.animate(ring, { duration: 1200, easing: 'ease-out' });
  }, [liveId, liveAmount, reducedMotion, addFloat]);

  const handleClick = () => {
    if (!interactive) return;
    if (!pending) {
      if (!pressed) addFloat(1, 'mine'); // pressing the chosen reaction again removes it: no "+1"
      if (!reducedMotion) {
        iconRef.current.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.35)', offset: 0.35 },
            { transform: 'scale(0.92)', offset: 0.7 },
            { transform: 'scale(1)' },
          ],
          { duration: 420, easing: 'ease-out' }
        );
        buttonRef.current.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(0.96)', offset: 0.3 },
            { transform: 'scale(1)' },
          ],
          { duration: 220, easing: 'ease-out' }
        );
      }
    }
    onReact(type);
  };

  const look = pressed ? 'border-brass bg-brass text-ink' : 'border-cream-dark bg-cream text-ink';
  const hover =
    interactive && !pending
      ? `cursor-pointer hover:shadow-md motion-safe:hover:-translate-y-0.5 ${
          pressed ? 'hover:bg-brass/90' : 'hover:border-brass/60'
        }`
      : interactive
        ? 'cursor-wait'
        : 'cursor-default';

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-pressed={pressed}
      aria-label={`${label}, ${count}`}
      disabled={!interactive}
      onClick={handleClick}
      className={`relative flex min-h-16 flex-col items-center justify-center gap-1.5 border px-1 py-2 transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${look} ${hover}`}
    >
      {/* The sheen sits in its own clipped layer so the rising "+1" can leave the button. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span
          ref={sheenRef}
          className={`absolute inset-y-0 -left-1/2 w-1/2 bg-linear-105 from-transparent to-transparent opacity-0 ${
            pressed ? 'via-cream/70' : 'via-brass/35'
          }`}
        />
      </span>
      <span className="flex items-center gap-1.5">
        <span ref={iconRef} className={`inline-flex ${pressed ? 'text-ink' : 'text-brass'}`}>
          <Icon filled={pressed} />
        </span>
        <span className="font-serif text-lg leading-none tabular-nums">{count}</span>
      </span>
      <span className="text-[11px] tracking-wide">{label}</span>
      {floats.map((item) => (
        <FloatingPlus
          key={item.id}
          id={item.id}
          amount={item.amount}
          tone={item.tone}
          still={reducedMotion}
          onDone={removeFloat}
        />
      ))}
    </button>
  );
}
