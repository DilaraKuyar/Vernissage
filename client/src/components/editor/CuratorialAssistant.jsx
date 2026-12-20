// Curatorial helpers for the exhibition editor:
// 1) MovementGuide: pick an art movement/era to filter The Met picker, get room-theme guidance,
//    or auto-fill the room with curated works from that movement.
// 2) AutoArrangeBar: one-click room layout suggestions across all four walls with instant Undo.
import { LAYOUT_STRATEGIES, MOVEMENTS } from '../../utils/curatorialLayout.js';

const THEME_LABELS = {
  white: 'White Gallery',
  dark: 'Dark Gallery',
  warm: 'Warm Sandstone',
};

export function MovementGuide({
  activeId,
  roomTheme,
  canAutoFill = false,
  autoFillLoading = false,
  onSelect,
  onApplyTheme,
  onAutoFill,
  onClear,
}) {
  const active = MOVEMENTS.find((m) => m.id === activeId) ?? null;

  return (
    <section
      aria-labelledby="movement-guide-title"
      className="mt-8 rounded-2xl border border-ink/10 bg-ivory/82 p-4 shadow-sm shadow-ink/5 backdrop-blur-sm sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2
            id="movement-guide-title"
            className="text-xs font-medium tracking-[0.22em] text-ink-soft uppercase"
          >
            Curate by movement
          </h2>
          <span
            aria-hidden="true"
            className="hidden h-px w-14 bg-linear-to-r from-antique-gold/75 to-transparent sm:inline-block"
          />
        </div>
        {active ? (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-ink-soft underline decoration-ink/25 underline-offset-4 transition-colors hover:text-ink"
          >
            Clear movement
          </button>
        ) : (
          <p className="text-xs text-ink-soft">
            Optional — choose an era to filter artworks and get room guidance.
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {MOVEMENTS.map((movement) => {
          const selected = movement.id === activeId;
          return (
            <button
              key={movement.id}
              type="button"
              onClick={() => (selected ? onClear() : onSelect(movement))}
              aria-pressed={selected}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold sm:text-sm ${
                selected
                  ? 'border-ink bg-ink text-ivory shadow-sm'
                  : 'border-ink/15 bg-ivory/80 text-ink hover:border-antique-gold hover:bg-sand/50'
              }`}
            >
              <span>{movement.label}</span>
              <span
                className={`ml-1.5 text-[11px] ${selected ? 'text-ivory/75' : 'text-ink-soft'}`}
              >
                {movement.era}
              </span>
            </button>
          );
        })}
      </div>

      {active && (
        <div className="mt-3.5 flex flex-col justify-between gap-3 border-t border-ink/10 pt-3.5 text-sm sm:flex-row sm:items-center">
          <p className="leading-relaxed text-ink-soft">
            <span className="font-serif font-medium text-ink">{active.label}:</span> {active.note}
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {roomTheme !== active.roomTheme ? (
              <button
                type="button"
                onClick={() => onApplyTheme(active.roomTheme)}
                className="rounded-full border border-antique-gold/60 bg-ivory px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-sand/70 focus-visible:outline-2 focus-visible:outline-antique-gold"
              >
                Use {THEME_LABELS[active.roomTheme]}
              </button>
            ) : (
              <span className="text-xs font-medium text-olive">
                {THEME_LABELS[active.roomTheme]} active
              </span>
            )}
            <button
              type="button"
              disabled={!canAutoFill || autoFillLoading}
              onClick={onAutoFill}
              className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-medium text-ivory transition-colors hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold disabled:cursor-not-allowed disabled:opacity-45"
            >
              {autoFillLoading ? 'Loading works…' : 'Auto-fill room (6 works)'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function AutoArrangeBar({
  count,
  activeStrategy = null,
  recommendedStrategy = null,
  busy = false,
  note = '',
  canUndo = false,
  onArrange,
  onUndo,
}) {
  const disabled = count < 2 || busy;

  return (
    <div className="mb-4 rounded-2xl border border-ink/10 bg-ivory/82 p-3.5 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium tracking-[0.18em] text-ink-soft uppercase">
          Suggest wall layout
        </p>
        {canUndo && (
          <button
            type="button"
            onClick={onUndo}
            disabled={busy}
            className="text-xs font-medium text-slate-blue underline underline-offset-4 transition-colors hover:text-ink disabled:opacity-40"
          >
            Undo arrangement
          </button>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {LAYOUT_STRATEGIES.map((strategy) => {
          const isActive = activeStrategy === strategy.id;
          const isRecommended = recommendedStrategy === strategy.id;
          return (
            <button
              key={strategy.id}
              type="button"
              title={strategy.description}
              disabled={disabled}
              aria-pressed={isActive}
              onClick={() => onArrange(strategy.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique-gold disabled:cursor-not-allowed disabled:opacity-45 ${
                isActive
                  ? 'border-ink bg-ink text-ivory shadow-sm'
                  : isRecommended
                    ? 'border-antique-gold bg-sand/70 text-ink hover:bg-sand'
                    : 'border-ink/15 bg-ivory text-ink hover:border-antique-gold hover:bg-sand/50'
              }`}
            >
              {strategy.label}
              {isRecommended && !isActive && (
                <span className="ml-1 text-[10px] text-antique-gold">· suggested</span>
              )}
            </button>
          );
        })}
      </div>

      <p role="status" className="mt-2.5 text-xs leading-relaxed text-ink-soft">
        {busy
          ? 'Measuring artwork tones to arrange the walls…'
          : note ||
            (count < 2
              ? 'Hang at least 2 artworks on the plan to auto-arrange them across the four walls.'
              : 'Pick a curatorial order above — you can still drag or swap any artwork afterwards.')}
      </p>
    </div>
  );
}
