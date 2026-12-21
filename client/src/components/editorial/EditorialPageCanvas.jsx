// Four Radically Distinct Editorial Magazine Page Architectures:
//   1) luxury-editorial     — Vogue / Harper's Bazaar (Bodoni Moda, full-bleed cover, double burnished-gold frames)
//   2) museum-catalogue     — The Met / MoMA (Cormorant + EB Garamond + IBM Plex Mono, archival dossier & specimen grid)
//   3) contemporary-journal — Kinfolk / Cereal (Lora + DM Sans, expansive oat-linen whitespace, unframed floating plates)
//   4) avant-garde          — Independent Art Press Zine (Syne + Space Grotesk, obsidian/vermilion/chalk Swiss poster grid)
// Guarantees via live DOM measurement (FittedEditorialBody) that NO sentence is ever clipped mid-sentence.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { apiAssetUrl } from '../../api/collection.js';
import {
  joinSentenceUnits,
  tokenizeBodySentences,
} from '../../utils/editorialPagination.js';
import {
  BODY_FONTS,
  HEADING_FONTS,
  pageAspectRatio,
  sharedDiptychHeading,
  splitEditorialTitle,
} from '../../utils/editorialTemplates.js';

const MONO_FONT = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
const AVANT_BODY_FONT = '"Space Grotesk", Inter, system-ui, sans-serif';

function SmartPlate({ src, fallbackSrc = '', alt = '', cover = false, className = '', style, onOrientation }) {
  const derivedFallback =
    fallbackSrc || (typeof src === 'string' && src.includes('size=large') ? src.replace('size=large', 'size=small') : '');
  const [activeSrc, setActiveSrc] = useState(src || derivedFallback || '');

  useEffect(() => {
    setActiveSrc(src || derivedFallback || '');
  }, [src, derivedFallback]);

  if (!activeSrc) {
    return (
      <div
        style={style}
        className={`flex items-center justify-center border border-current/15 text-[10px] tracking-[0.22em] uppercase opacity-45 ${className}`}
      >
        No plate
      </div>
    );
  }
  return (
    <img
      src={apiAssetUrl(activeSrc)}
      alt={alt}
      style={style}
      loading="lazy"
      draggable={false}
      onError={() => {
        if (derivedFallback && activeSrc !== derivedFallback) {
          setActiveSrc(derivedFallback);
        }
      }}
      onLoad={(e) => {
        if (!onOrientation) return;
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        if (w && h) onOrientation(w / h);
      }}
      className={`${cover ? 'size-full object-cover' : 'max-h-full max-w-full object-contain'} block min-h-0 min-w-0 ${className}`}
    />
  );
}

// Responsive display headline size capped cleanly to 2-3 lines and tuned per editorial direction
function headlineSizeClass(text = '', compact = false, base = 'lg', template = 'luxury-editorial') {
  if (compact) return 'line-clamp-2 text-[8px] leading-tight';
  const len = (text || '').length;

  if (template === 'avant-garde') {
    if (base === 'cover') {
      if (len > 36) return 'line-clamp-3 text-[clamp(1.3rem,2.4vw,2rem)] leading-[0.96] font-extrabold uppercase tracking-tight';
      return 'line-clamp-3 text-[clamp(1.65rem,3.3vw,2.75rem)] leading-[0.92] font-extrabold uppercase tracking-tight';
    }
    if (len > 48) return 'line-clamp-3 text-[clamp(0.95rem,1.5vw,1.28rem)] leading-[1.05] font-extrabold uppercase tracking-tight';
    return 'line-clamp-3 text-[clamp(1.18rem,2vw,1.72rem)] leading-[1.0] font-extrabold uppercase tracking-tight';
  }

  if (template === 'contemporary-journal') {
    if (base === 'cover') {
      return 'line-clamp-3 text-[clamp(1.15rem,2vw,1.65rem)] leading-[1.2] font-normal tracking-[0.04em]';
    }
    return 'line-clamp-3 text-[clamp(0.95rem,1.35vw,1.22rem)] leading-[1.24] font-normal tracking-[0.02em]';
  }

  if (base === 'cover') {
    if (len > 48) return 'line-clamp-3 text-[clamp(1.15rem,2.1vw,1.75rem)] leading-[1.08] font-normal';
    return 'line-clamp-3 text-[clamp(1.5rem,3vw,2.5rem)] leading-[1.02] font-normal';
  }
  if (len > 65) return 'line-clamp-3 text-[clamp(0.92rem,1.28vw,1.14rem)] leading-[1.18] font-normal';
  if (len > 36) return 'line-clamp-3 text-[clamp(1.04rem,1.55vw,1.36rem)] leading-[1.14] font-normal';
  return 'line-clamp-3 text-[clamp(1.22rem,1.95vw,1.68rem)] leading-[1.08] font-normal';
}

function ArtworkDossierFooter({ meta, template, accent, muted }) {
  if (!meta) return null;
  const rows = [
    meta.artist && { label: 'Artist', value: meta.artist },
    meta.date && { label: 'Date', value: meta.date },
    meta.medium && { label: 'Medium', value: meta.medium },
    meta.culture && { label: 'Culture', value: meta.culture },
    meta.department && { label: 'Collection', value: meta.department },
  ].filter(Boolean);
  if (rows.length === 0) return null;

  const isCatalogue = template === 'museum-catalogue';
  const isAvant = template === 'avant-garde';
  const isJournal = template === 'contemporary-journal';

  return (
    <div
      className={`mt-3 shrink-0 border-t pt-2.5 ${
        isJournal ? 'text-center' : isAvant ? 'border-t-2' : ''
      }`}
      style={{
        borderColor: isAvant ? accent : `${accent}45`,
        fontFamily: isCatalogue ? MONO_FONT : undefined,
      }}
    >
      <p
        className="mb-1.5 text-[7.5px] tracking-[0.24em] uppercase"
        style={{ color: accent }}
      >
        {isCatalogue ? 'Archival Provenance' : isAvant ? 'Object Spec' : 'Plate Dossier'}
      </p>
      <dl
        className={`grid gap-x-3 gap-y-1 text-[8.5px] leading-snug ${
          isJournal ? 'grid-cols-1' : 'grid-cols-2'
        }`}
        style={{ color: muted }}
      >
        {rows.slice(0, 4).map((row) => (
          <div key={row.label} className="min-w-0 truncate">
            <dt className="inline font-semibold uppercase opacity-80" style={{ color: accent }}>
              {row.label}:{' '}
            </dt>
            <dd className="inline">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function cleanDisplayHeading(page) {
  if (!page) return '';
  if (page.type === 'plate-editorial' || page.type === 'plate-full') {
    return splitEditorialTitle(page.heading || page.artworkMeta?.title || '').displayTitle;
  }
  if (page.type === 'diptych') {
    const raw = (page.heading || '').trim();
    if (!raw || raw.includes(' / ')) {
      return sharedDiptychHeading(page.artworkMeta, page.secondaryArtworkMeta);
    }
    return raw;
  }
  return page.heading || '';
}

function formatCaptionCredits(meta) {
  if (!meta) return '';
  return [meta.artist, meta.date, meta.medium].filter(Boolean).join(' · ');
}

function isDuplicateTechnicalCaption(body = '', primaryMeta, secondaryMeta) {
  const text = String(body || '').trim();
  if (!text) return true;
  if (/\bis executed in\b/i.test(text)) return true;
  const mediums = [primaryMeta?.medium, secondaryMeta?.medium]
    .map((m) => String(m || '').trim().toLowerCase())
    .filter((m) => m.length >= 4);
  if (mediums.length === 0) return false;
  const lower = text.toLowerCase();
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const everyLineHasMedium =
    lines.length <= 2 &&
    lines.every((line) => mediums.some((m) => line.toLowerCase().includes(m)));
  return everyLineHasMedium && lower.includes(':');
}

function parseTocEntries(rawBody = '') {
  return String(rawBody || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const parts = line.split('·');
      const num =
        parts.length > 1 ? parts[0].trim() : String(idx + 1).padStart(2, '0');
      const rawRest = parts.length > 1 ? parts.slice(1).join('·').trim() : line;
      // Clean verbose ", from ..." or "(...)" fragments inside legacy TOC lines too
      const dashParts = rawRest.split(' — ');
      const label =
        dashParts.length > 1
          ? `${dashParts[0].trim()} — ${splitEditorialTitle(dashParts.slice(1).join(' — ')).displayTitle}`
          : rawRest;
      return { num, label, raw: `${num} · ${label}` };
    });
}

const TOC_FIT_STEPS = [
  { fontSize: 9.8, lineHeight: 1.38, rowGap: 5, twoCols: false },
  { fontSize: 9.0, lineHeight: 1.32, rowGap: 3.5, twoCols: false },
  { fontSize: 8.3, lineHeight: 1.26, rowGap: 2.5, twoCols: false },
  { fontSize: 8.2, lineHeight: 1.28, rowGap: 3.5, twoCols: true },
  { fontSize: 7.5, lineHeight: 1.22, rowGap: 2.5, twoCols: true },
];

// Live DOM-measured TOC list: automatically adjusts density or switches to a clean 2-column grid
// so EVERY entry (Plate I..XII, Visitor Voices, etc.) fits completely with ZERO vertical or text clipping.
function FittedTocList({
  body = '',
  template = 'luxury-editorial',
  accent,
  fg,
  muted,
  headingFamily,
  visibilityKey = 0,
  className = '',
  style,
}) {
  const containerRef = useRef(null);
  const entries = useMemo(() => parseTocEntries(body), [body]);
  const [stepIdx, setStepIdx] = useState(0);
  const [resizeTick, setResizeTick] = useState(0);
  const measureKey = `${body}::${template}::${visibilityKey}::${resizeTick}`;
  const [measuredKey, setMeasuredKey] = useState('');

  useLayoutEffect(() => {
    // Start slightly denser when there are many entries (or on compact Square Avant-Garde trim)
    const initial =
      template === 'avant-garde' && entries.length > 8
        ? 3
        : entries.length > 10
          ? 1
          : 0;
    setStepIdx(initial);
    setMeasuredKey(measureKey);
  }, [measureKey, entries.length, template]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let rafId = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setResizeTick((n) => n + 1));
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || measuredKey !== measureKey || el.clientHeight < 16) return;
    if (el.scrollHeight > el.clientHeight + 1 && stepIdx < TOC_FIT_STEPS.length - 1) {
      setStepIdx((prev) => prev + 1);
    }
  }, [stepIdx, measuredKey, measureKey]);

  const step = TOC_FIT_STEPS[stepIdx] || TOC_FIT_STEPS[0];
  const isAvant = template === 'avant-garde';
  const isCatalogue = template === 'museum-catalogue';
  const isJournal = template === 'contemporary-journal';

  return (
    <div ref={containerRef} style={style} className={`min-h-0 flex-1 overflow-hidden ${className}`}>
      <ul
        style={{
          fontSize: `${step.fontSize}px`,
          lineHeight: step.lineHeight,
          rowGap: `${step.rowGap}px`,
          columnGap: step.twoCols ? '14px' : undefined,
          fontFamily: isCatalogue ? MONO_FONT : undefined,
        }}
        className={`grid ${step.twoCols ? 'grid-cols-2 items-start' : 'grid-cols-1'}`}
      >
        {entries.map((entry, idx) => {
          if (isAvant) {
            return (
              <li
                key={idx}
                className="flex min-w-0 items-baseline gap-2 border-b pb-1"
                style={{ borderColor: `${fg}22` }}
              >
                <span
                  className="shrink-0 font-bold"
                  style={{ color: accent, fontFamily: headingFamily }}
                >
                  {entry.num}
                </span>
                <span className="min-w-0 break-words font-semibold tracking-wide uppercase">
                  {entry.label}
                </span>
              </li>
            );
          }

          if (isCatalogue) {
            return (
              <li key={idx} className="flex min-w-0 items-baseline gap-1.5">
                <span className="min-w-0 break-words">{entry.label}</span>
                <span className="min-w-2 flex-1 border-b border-dotted border-current/30" />
                <span className="shrink-0" style={{ color: accent }}>
                  {entry.num}
                </span>
              </li>
            );
          }

          if (isJournal) {
            return (
              <li
                key={idx}
                className="min-w-0 break-words"
                style={{ color: idx === 0 ? fg : muted }}
              >
                <span className="mr-1.5 opacity-65">{entry.num}</span>
                <span>{entry.label}</span>
              </li>
            );
          }

          /* Luxury Editorial */
          return (
            <li
              key={idx}
              className="flex min-w-0 items-baseline gap-2 border-b pb-1"
              style={{ borderColor: `${accent}26` }}
            >
              <span className="shrink-0 font-medium" style={{ color: accent }}>
                {entry.num}
              </span>
              <span className="min-w-0 break-words">{entry.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const FONT_STEP_CONFIG = {
  generous: [
    { size: 12.2, lineHeight: 1.62 },
    { size: 11.4, lineHeight: 1.56 },
    { size: 10.6, lineHeight: 1.5 },
    { size: 9.8, lineHeight: 1.44 },
    { size: 9.1, lineHeight: 1.38 },
    { size: 8.5, lineHeight: 1.34 },
    { size: 7.9, lineHeight: 1.3 },
  ],
  classic: [
    { size: 11.6, lineHeight: 1.58 },
    { size: 10.8, lineHeight: 1.52 },
    { size: 10.0, lineHeight: 1.46 },
    { size: 9.3, lineHeight: 1.4 },
    { size: 8.6, lineHeight: 1.35 },
    { size: 8.0, lineHeight: 1.3 },
  ],
  compact: [
    { size: 10.6, lineHeight: 1.5 },
    { size: 9.8, lineHeight: 1.44 },
    { size: 9.1, lineHeight: 1.38 },
    { size: 8.5, lineHeight: 1.34 },
    { size: 7.9, lineHeight: 1.3 },
  ],
};

function escapeRegExp(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Tasteful, selective editorial micro-typography:
// - Supports explicit user **bold** and *italic* markup.
// - Otherwise selectively highlights key anchors per paragraph (artwork titles in semibold italic,
//   artist names & key years/centuries in semibold, quoted phrases in italic, and guestbook authors
//   in accent semibold) — keeping 85%+ of prose clean regular weight for effortless readability.
function renderEditorialParagraph(para = '', { emphasisTerms, accentColor, isVoices = false } = {}) {
  const text = String(para || '');
  if (!text) return null;

  // 1) Explicit manual **bold** or *italic* markup takes full precedence
  if (/\*\*[^*]+\*\*|\*[^*]+\*/.test(text)) {
    const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return tokens.map((tok, i) => {
      if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
        return (
          <strong key={i} className="font-semibold">
            {tok.slice(2, -2)}
          </strong>
        );
      }
      if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
        return (
          <em key={i} className="italic">
            {tok.slice(1, -1)}
          </em>
        );
      }
      return tok;
    });
  }

  // 2) Guestbook / Visitor Voices: italicize quoted reflection and emphasize the visitor name
  if (isVoices) {
    const voiceMatch = /^(“[^”]+”|"[^"]+")(\s*—\s*)(.+)$/.exec(text.trim());
    if (voiceMatch) {
      return (
        <>
          <em className="italic">{voiceMatch[1]}</em>
          <span className="opacity-65">{voiceMatch[2]}</span>
          <strong className="font-semibold" style={accentColor ? { color: accentColor } : undefined}>
            {voiceMatch[3]}
          </strong>
        </>
      );
    }
  }

  // 3) Selective automatic highlights (max 1 hit per title/artist + max 2 historical dates)
  const titleSet = new Set(
    (emphasisTerms?.titles || []).map((t) => t.toLowerCase()).filter(Boolean)
  );
  const artistSet = new Set(
    (emphasisTerms?.artists || []).map((a) => a.toLowerCase()).filter(Boolean)
  );

  const entityPatterns = [
    ...(emphasisTerms?.titles || []),
    ...(emphasisTerms?.artists || []),
  ]
    .filter((t) => t && t.length >= 4)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);

  const parts = [];
  const patternPieces = [
    '(“[^”]{2,80}”)',
    ...(entityPatterns.length > 0 ? [`(\\b(?:${entityPatterns.join('|')})\\b)`] : []),
    '(\\b(?:ca\\.\\s*)?(?:1[2-9]\\d{2}|20\\d{2})(?:s)?\\b|\\b\\d{1,2}(?:st|nd|rd|th)[-\\s]century\\b)',
  ];
  const regex = new RegExp(patternPieces.join('|'), 'gi');

  const usedEntities = new Set();
  let dateHits = 0;
  let lastIndex = 0;
  let match;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    const full = match[0];
    const start = match.index;
    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }

    const lower = full.toLowerCase();
    if (full.startsWith('“') && full.endsWith('”')) {
      parts.push(
        <em key={`q-${keyIdx++}`} className="italic">
          {full}
        </em>
      );
    } else if (titleSet.has(lower) && !usedEntities.has(lower)) {
      usedEntities.add(lower);
      parts.push(
        <em key={`t-${keyIdx++}`} className="font-semibold italic">
          {full}
        </em>
      );
    } else if (artistSet.has(lower) && !usedEntities.has(lower)) {
      usedEntities.add(lower);
      parts.push(
        <strong key={`a-${keyIdx++}`} className="font-semibold">
          {full}
        </strong>
      );
    } else if (/^(?:ca\.\s*)?(?:1[2-9]\d{2}|20\d{2})|century$/i.test(full) && dateHits < 2) {
      dateHits += 1;
      parts.push(
        <strong key={`d-${keyIdx++}`} className="font-semibold">
          {full}
        </strong>
      );
    } else {
      parts.push(full);
    }

    lastIndex = start + full.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length > 0 ? parts : text;
}

// Live DOM-measured body renderer: guarantees zero mid-sentence cutoffs across all viewports and StPageFlip reveals.
function FittedEditorialBody({
  text = '',
  scale = 'classic',
  dropCap = false,
  dropCapColor = '',
  indentFollowups = false,
  emphasisTerms,
  accentColor = '',
  isVoices = false,
  visibilityKey = 0,
  className = '',
  style,
  onOverflowChange,
}) {
  const containerRef = useRef(null);
  const units = useMemo(() => tokenizeBodySentences(text), [text]);
  const steps = FONT_STEP_CONFIG[scale] || FONT_STEP_CONFIG.classic;

  const [fitState, setFitState] = useState(() => ({
    stepIndex: 0,
    sentenceCount: units.length,
    low: 1,
    high: units.length,
    searching: false,
    settled: true,
    measuredKey: '',
  }));
  const [resizeTick, setResizeTick] = useState(0);

  const measureKey = `${text}::${scale}::${dropCap}::${visibilityKey}::${resizeTick}`;

  useLayoutEffect(() => {
    setFitState({
      stepIndex: 0,
      sentenceCount: units.length,
      low: 1,
      high: units.length,
      searching: false,
      settled: false,
      measuredKey: measureKey,
    });
  }, [measureKey, units.length]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let rafId = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setResizeTick((n) => n + 1));
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || fitState.measuredKey !== measureKey || fitState.settled) return;
    // Hidden StPageFlip pages have clientHeight === 0; do NOT mark settled until visible,
    // so when the page flips open it immediately measures accurately!
    if (el.clientHeight < 16) return;
    if (units.length === 0) {
      setFitState((prev) => (prev.settled ? prev : { ...prev, settled: true }));
      return;
    }

    const overflows = el.scrollHeight > el.clientHeight + 1;

    if (!fitState.searching) {
      if (!overflows) {
        setFitState((prev) => ({ ...prev, settled: true }));
        return;
      }
      if (fitState.stepIndex < steps.length - 1) {
        setFitState((prev) => ({ ...prev, stepIndex: prev.stepIndex + 1 }));
        return;
      }
      if (units.length <= 1) {
        setFitState((prev) => ({ ...prev, settled: true }));
        return;
      }
      const nextHigh = units.length - 1;
      const mid = Math.ceil((1 + nextHigh) / 2);
      setFitState((prev) => ({
        ...prev,
        searching: true,
        low: 1,
        high: nextHigh,
        sentenceCount: mid,
      }));
      return;
    }

    const nextLow = overflows ? fitState.low : fitState.sentenceCount;
    const nextHigh = overflows ? Math.max(fitState.low, fitState.sentenceCount - 1) : fitState.high;

    if (nextLow >= nextHigh) {
      setFitState((prev) => ({
        ...prev,
        low: nextLow,
        high: nextLow,
        sentenceCount: nextLow,
        searching: false,
        settled: true,
      }));
      return;
    }

    const nextMid = Math.ceil((nextLow + nextHigh) / 2);
    setFitState((prev) => ({
      ...prev,
      low: nextLow,
      high: nextHigh,
      sentenceCount: nextMid,
    }));
  }, [fitState, measureKey, steps.length, units.length]);

  const visibleUnits = useMemo(
    () => units.slice(0, Math.max(0, fitState.sentenceCount)),
    [units, fitState.sentenceCount]
  );

  const visibleParagraphs = useMemo(() => {
    const joined = joinSentenceUnits(visibleUnits);
    return joined ? joined.split(/\n{2,}/).filter(Boolean) : [];
  }, [visibleUnits]);

  const remainingText = useMemo(() => {
    if (fitState.sentenceCount >= units.length) return '';
    return joinSentenceUnits(units.slice(fitState.sentenceCount));
  }, [units, fitState.sentenceCount]);

  useEffect(() => {
    if (!onOverflowChange || !fitState.settled) return;
    onOverflowChange({
      overflowed: Boolean(remainingText),
      fittedText: joinSentenceUnits(visibleUnits),
      remainingText,
    });
  }, [fitState.settled, onOverflowChange, remainingText, visibleUnits]);

  const activeFont = steps[fitState.stepIndex] || steps[0];

  return (
    <div
      ref={containerRef}
      style={{
        ...style,
        fontSize: `${activeFont.size}px`,
        lineHeight: activeFont.lineHeight,
      }}
      className={`min-h-0 flex-1 overflow-hidden antialiased ${className}`}
    >
      {visibleParagraphs.map((para, idx) => (
        <p
          key={idx}
          className={`${idx < visibleParagraphs.length - 1 ? 'mb-2.5' : 'mb-0'} ${
            idx === 0 && dropCap
              ? 'first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-[2.75em] first-letter:leading-[0.8] first-letter:font-semibold'
              : ''
          } ${indentFollowups && idx > 0 ? 'indent-3' : ''}`}
          style={idx === 0 && dropCap && dropCapColor ? { '--drop-color': dropCapColor } : undefined}
        >
          {renderEditorialParagraph(para, { emphasisTerms, accentColor, isVoices })}
        </p>
      ))}
    </div>
  );
}

export default function EditorialPageCanvas({
  page,
  pageNumber = 1,
  publication,
  showPrintGuides = false,
  compact = false,
  visibilityKey = 0,
  className = '',
  onOverflowChange,
}) {
  const [imgRatio, setImgRatio] = useState(null);

  useEffect(() => {
    setImgRatio(null);
  }, [page?.id, page?.imageUrl, page?.imageUrlLarge]);

  const template = publication?.template || 'luxury-editorial';
  const isLuxury = template === 'luxury-editorial';
  const isCatalogue = template === 'museum-catalogue';
  const isJournal = template === 'contemporary-journal';
  const isAvant = template === 'avant-garde';

  const palette = publication?.palette || {
    paper: '#f7f9fc',
    ink: '#0f172a',
    accent: '#25538a',
    muted: '#52647a',
  };
  const typography = publication?.typography || {
    headingFont: 'didot',
    bodyFont: 'inter',
    scale: 'classic',
  };
  const overrides = page?.styleOverrides || {};

  // Avant-Garde alternates obsidian-dark dramatic statement pages (quotes & even editorial plates)
  const avantDarkPage =
    isAvant &&
    !overrides.background &&
    (page.type === 'quote' || (page.type === 'plate-editorial' && pageNumber % 2 === 0));

  const bg = overrides.background || (avantDarkPage ? '#101010' : palette.paper);
  const fg = overrides.textColor || (avantDarkPage ? '#f6f4ef' : palette.ink);
  const accent = overrides.accentColor || palette.accent;
  const muted =
    overrides.textColor || avantDarkPage
      ? `${fg}b0`
      : palette.muted;

  const headingFamily =
    HEADING_FONTS[overrides.headingFont || typography.headingFont]?.css ||
    HEADING_FONTS.didot.css;
  const bodyFamily = isAvant
    ? AVANT_BODY_FONT
    : BODY_FONTS[overrides.bodyFont || typography.bodyFont]?.css || BODY_FONTS.inter.css;
  const bodyScale = typography.scale || 'classic';

  const alignClass =
    overrides.textAlign === 'center'
      ? 'text-center'
      : overrides.textAlign === 'right'
        ? 'text-right'
        : 'text-left';

  const ratio = pageAspectRatio(publication?.printSpec?.pageSize);
  const isFullBleedLuxuryCover = isLuxury && page.type === 'cover';
  const isFullBleedAvantCover = isAvant && page.type === 'cover';
  const pad = compact
    ? 'p-2.5'
    : isFullBleedLuxuryCover || isFullBleedAvantCover
      ? 'p-0'
      : isJournal
        ? 'p-[9.5%]'
        : isAvant
          ? 'p-[5.5%]'
          : 'p-[6.5%]';

  const isLandscape = imgRatio !== null && imgRatio > 1.08;
  const hasPlateImage = Boolean(page?.imageUrlLarge || page?.imageUrl);
  const displayHeading = cleanDisplayHeading(page);
  const emphasisTerms = useMemo(
    () => ({
      titles: [
        page?.artworkMeta?.title ? splitEditorialTitle(page.artworkMeta.title).displayTitle : '',
        page?.secondaryArtworkMeta?.title
          ? splitEditorialTitle(page.secondaryArtworkMeta.title).displayTitle
          : '',
        page?.type === 'plate-editorial' || (page?.type === 'foreword' && page?.artworkMeta)
          ? displayHeading
          : '',
      ].filter((t) => t && t.length >= 4 && t !== 'Untitled'),
      artists: [
        page?.artworkMeta?.artist || '',
        page?.secondaryArtworkMeta?.artist || '',
        publication?.editorName || '',
      ]
        .map((a) => String(a || '').replace(/\([^)]*\)/g, '').replace(/,.*$/, '').trim())
        .filter((a) => a.length >= 4),
    }),
    [page, displayHeading, publication?.editorName]
  );
  const effectiveBody =
    page?.type === 'diptych' &&
    isDuplicateTechnicalCaption(page.body, page.artworkMeta, page.secondaryArtworkMeta)
      ? ''
      : page?.body || '';
  const hasBodyText = Boolean(effectiveBody.trim());

  const hasFittedBody =
    !compact &&
    hasBodyText &&
    (page.type === 'foreword' ||
      page.type === 'voices' ||
      page.type === 'plate-editorial' ||
      page.type === 'diptych' ||
      page.type === 'colophon');

  useEffect(() => {
    if (!hasFittedBody && onOverflowChange) {
      onOverflowChange({ overflowed: false, fittedText: page?.body || '', remainingText: '' });
    }
  }, [hasFittedBody, onOverflowChange, page?.body]);

  const showForewordQuote =
    !compact &&
    page.type === 'foreword' &&
    Boolean(page.quote?.trim()) &&
    !(page.body || '').trim().startsWith(page.quote.trim().slice(0, 48));

  return (
    <div
      style={{
        aspectRatio: String(ratio),
        backgroundColor: bg,
        color: fg,
        fontFamily: bodyFamily,
      }}
      className={`relative flex w-full flex-col overflow-hidden select-none ${pad} ${alignClass} ${className}`}
    >
      {/* Print Bleed & Safe Margin Guides */}
      {showPrintGuides && !compact && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2%] z-30 border border-dashed border-terracotta/55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[6.5%] z-30 border border-dotted border-slate-blue/45"
          />
        </>
      )}

      {/* Museum Catalogue Archival Outer Double Frame on Cover */}
      {isCatalogue && page.type === 'cover' && !compact && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3.2%] border"
          style={{ borderColor: `${accent}65` }}
        >
          <div className="absolute inset-1 border" style={{ borderColor: `${accent}35` }} />
        </div>
      )}

      {/* ==================== RUNNING HEADER (4 Distinct Styles) ==================== */}
      {page.type !== 'cover' && !compact && (
        isAvant ? (
          <div
            className="mb-[3.5%] flex shrink-0 items-center justify-between gap-2 border-b-2 pb-1.5"
            style={{ borderColor: avantDarkPage ? accent : fg }}
          >
            <span className="truncate text-[8.5px] font-bold tracking-[0.18em] uppercase">
              {publication?.title || 'Vernissage'}
            </span>
            <span
              className="shrink-0 px-1.5 py-0.5 text-[7.5px] font-bold tracking-[0.16em] uppercase"
              style={{ backgroundColor: accent, color: '#f6f4ef' }}
            >
              {publication?.issueNumber || 'ZINE'}
            </span>
          </div>
        ) : isCatalogue ? (
          <div
            className="mb-[3.5%] flex shrink-0 items-center justify-between gap-2 border-t border-b py-1 text-[7.5px] tracking-[0.2em] uppercase"
            style={{ borderColor: `${accent}60`, color: accent, fontFamily: MONO_FONT }}
          >
            <span className="truncate">{publication?.title || 'Monograph'}</span>
            <span className="shrink-0">
              {publication?.issueNumber || 'CAT.'} · {publication?.publicationDate || 'ARCHIVE'}
            </span>
          </div>
        ) : isJournal ? (
          <div
            className="mb-[4%] flex shrink-0 items-center justify-center gap-2 text-[8px] tracking-[0.28em] uppercase"
            style={{ color: muted }}
          >
            <span className="truncate">{publication?.title || 'Vernissage'}</span>
            <span className="inline-block size-1 rounded-full" style={{ backgroundColor: accent }} />
            <span className="shrink-0">{publication?.publicationDate || 'Journal'}</span>
          </div>
        ) : (
          /* Luxury Editorial: Centered high-fashion masthead + double burnished gold hairline */
          <div className="mb-[3.5%] shrink-0 text-center">
            <div className="flex items-center justify-between gap-2 pb-1 text-[8px] tracking-[0.32em] uppercase">
              <span className="truncate" style={{ color: muted }}>
                {publication?.title || 'Vernissage'}
              </span>
              <span className="shrink-0 font-medium" style={{ color: accent }}>
                V E R N I S S A G E
              </span>
              <span className="shrink-0" style={{ color: muted }}>
                {publication?.publicationDate || publication?.issueNumber}
              </span>
            </div>
            <div className="h-[3px] border-t border-b" style={{ borderColor: `${accent}65` }} />
          </div>
        )
      )}

      {/* ==================== COVER (4 Radically Different Covers) ==================== */}
      {page.type === 'cover' && isLuxury && (
        /* LUXURY EDITORIAL COVER: Full-bleed Modern Blue Vogue/Art Issue dramatic hero cover */
        <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[#0c1628] text-[#f5f8fc]">
          <SmartPlate
            src={page.imageUrlLarge || page.imageUrl}
            alt={page.heading}
            cover
            className="absolute inset-0 size-full"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(11,22,42,0.72) 0%, rgba(11,22,42,0.12) 32%, rgba(11,22,42,0.16) 58%, rgba(11,22,42,0.88) 100%)',
            }}
          />
          {/* Top Modern Cobalt-Ice Masthead */}
          <div className={`relative z-10 text-center ${compact ? 'px-2 pt-2' : 'px-[7%] pt-[6.5%]'}`}>
            <p
              style={{ fontFamily: headingFamily, color: '#eef4fc' }}
              className={
                compact
                  ? 'text-[7px] tracking-[0.28em] uppercase'
                  : 'text-[clamp(1.25rem,2.6vw,2.1rem)] tracking-[0.34em] uppercase'
              }
            >
              Vernissage
            </p>
            {!compact && page.kicker && (
              <p className="mt-1 text-[8px] tracking-[0.28em] text-[#b8d0ee] uppercase">
                {page.kicker}
              </p>
            )}
          </div>
          {/* Bottom Dramatic Title Overlay */}
          <div className={`relative z-10 ${compact ? 'px-2 pb-2' : 'px-[7%] pb-[7%]'}`}>
            <span
              aria-hidden="true"
              className="mb-2.5 block h-[2px] w-14"
              style={{ backgroundColor: '#7ea8dc' }}
            />
            <h2
              style={{ fontFamily: headingFamily }}
              className={`tracking-tight text-[#f5f8fc] ${headlineSizeClass(
                page.heading || publication?.title,
                compact,
                'cover',
                template
              )}`}
            >
              {page.heading || publication?.title}
            </h2>
            {!compact && (
              <div className="mt-2.5 flex items-end justify-between gap-3 border-t border-[#d8e6f8]/25 pt-2">
                <p className="max-w-[70%] text-[10.5px] leading-snug text-[#dce7f5] italic">
                  {page.subheading}
                </p>
                {(publication?.editorName || page.quoteAuthor) && (
                  <p className="shrink-0 text-[8px] tracking-[0.24em] text-[#9ec0ea] uppercase">
                    Ed. {publication?.editorName || page.quoteAuthor}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {page.type === 'cover' && isCatalogue && (
        /* MUSEUM CATALOGUE COVER: Structured Archival Dossier with Slate-Blue Rules & Monospace Index */
        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between p-[2%]">
          <div
            className="flex shrink-0 items-center justify-between border-b pb-2"
            style={{ borderColor: `${accent}65`, fontFamily: MONO_FONT }}
          >
            <span className={compact ? 'text-[5px] uppercase' : 'text-[8px] tracking-[0.22em] uppercase'} style={{ color: accent }}>
              Exhibition Monograph
            </span>
            {!compact && (
              <span className="text-[8px] tracking-[0.18em] uppercase" style={{ color: muted }}>
                {page.kicker || publication?.issueNumber}
              </span>
            )}
          </div>

          <div className="my-[4%] flex min-h-0 flex-1 flex-col items-center justify-center">
            <div
              className="flex h-full max-h-full w-[86%] items-center justify-center border bg-white/50 p-2.5"
              style={{ borderColor: `${accent}45` }}
            >
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={page.heading}
                className="max-h-full max-w-full"
              />
            </div>
          </div>

          <div className="shrink-0 border-t-2 pt-3" style={{ borderColor: accent }}>
            <h2
              style={{ fontFamily: headingFamily }}
              className={`tracking-tight ${headlineSizeClass(
                page.heading || publication?.title,
                compact,
                'cover',
                template
              )}`}
            >
              {page.heading || publication?.title}
            </h2>
            {!compact && (
              <div
                className="mt-2.5 grid grid-cols-[1fr_auto] items-end gap-3 border-t pt-2 text-[8.5px]"
                style={{ borderColor: `${accent}40`, fontFamily: MONO_FONT, color: muted }}
              >
                <span className="truncate">{page.subheading}</span>
                <span className="shrink-0 uppercase" style={{ color: accent }}>
                  Curator: {publication?.editorName || page.quoteAuthor || 'Archive'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {page.type === 'cover' && isJournal && (
        /* CONTEMPORARY JOURNAL COVER: Whisper-Quiet Kinfolk / Cereal Expansive Linen Whitespace */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-between py-[2%] text-center">
          <div className="shrink-0">
            <p
              className={compact ? 'text-[5px] uppercase' : 'text-[8px] tracking-[0.36em] uppercase'}
              style={{ color: accent }}
            >
              Vernissage Journal
            </p>
            <h2
              style={{ fontFamily: headingFamily }}
              className={`mt-2 ${headlineSizeClass(
                page.heading || publication?.title,
                compact,
                'cover',
                template
              )}`}
            >
              {page.heading || publication?.title}
            </h2>
          </div>

          <div className="my-[6%] flex min-h-0 w-[68%] flex-1 items-center justify-center overflow-hidden">
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.heading}
              className="max-h-full max-w-full"
            />
          </div>

          {!compact && (
            <div className="shrink-0 space-y-1.5">
              {page.subheading && (
                <p className="mx-auto max-w-[82%] text-[10px] leading-relaxed italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
              <p className="text-[7.5px] tracking-[0.28em] uppercase" style={{ color: accent }}>
                {[page.kicker, publication?.editorName].filter(Boolean).join('  ·  ')}
              </p>
            </div>
          )}
        </div>
      )}

      {page.type === 'cover' && isAvant && (
        /* AVANT-GARDE COVER: Stark Swiss Poster Split Obsidian + Vermilion + Chalk Grid */
        <div className="relative grid min-h-0 flex-1 grid-cols-[1.08fr_0.92fr] bg-[#f6f4ef] text-[#101010]">
          {/* Left Chalk + Vermilion Brutalist Column */}
          <div className={`flex min-h-0 flex-col justify-between ${compact ? 'p-2' : 'p-[10%]'}`}>
            <div>
              <span
                className={`inline-block font-bold tracking-[0.18em] uppercase ${
                  compact ? 'px-1 py-0.5 text-[5px]' : 'px-2 py-0.5 text-[8px]'
                }`}
                style={{ backgroundColor: accent, color: '#f6f4ef' }}
              >
                {publication?.issueNumber || 'ZINE 01'}
              </span>
              <h2
                style={{ fontFamily: headingFamily }}
                className={`mt-3 ${headlineSizeClass(
                  page.heading || publication?.title,
                  compact,
                  'cover',
                  template
                )}`}
              >
                {page.heading || publication?.title}
              </h2>
            </div>

            {!compact && (
              <div className="space-y-2 border-t-2 border-[#101010] pt-2.5">
                {page.subheading && (
                  <p className="text-[10px] leading-snug font-medium text-[#101010]/80">
                    {page.subheading}
                  </p>
                )}
                <p className="text-[8px] font-bold tracking-[0.2em] uppercase" style={{ color: accent }}>
                  VERNISSAGE PRESS · {publication?.editorName || 'ED.'}
                </p>
              </div>
            )}
          </div>

          {/* Right Obsidian Black Panel with Framed Vermilion Plate */}
          <div
            className={`relative flex min-h-0 flex-col justify-between bg-[#101010] text-[#f6f4ef] ${
              compact ? 'p-1.5' : 'p-[9%]'
            }`}
          >
            {!compact && (
              <div className="flex items-center justify-between text-[7.5px] font-bold tracking-[0.24em] text-[#f6f4ef]/70 uppercase">
                <span>+</span>
                <span>{publication?.publicationDate || 'EDITION'}</span>
                <span>+</span>
              </div>
            )}
            <div
              className="my-2 min-h-0 flex-1 overflow-hidden border-2 p-1.5"
              style={{ borderColor: accent }}
            >
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={page.heading}
                cover
                className="size-full"
              />
            </div>
            {!compact && (
              <div className="h-2.5 w-full" style={{ backgroundColor: accent }} />
            )}
          </div>
        </div>
      )}

      {/* ==================== TABLE OF CONTENTS (4 Distinct Styles, Zero Overflow) ==================== */}
      {page.type === 'toc' && (
        isAvant ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-end justify-between border-b-2 pb-2" style={{ borderColor: fg }}>
              <h2
                style={{ fontFamily: headingFamily }}
                className={compact ? 'text-[9px] font-extrabold uppercase' : 'text-[clamp(1.4rem,2.5vw,2rem)] leading-none font-extrabold uppercase'}
              >
                Index
              </h2>
              {!compact && (
                <span className="text-[8px] font-bold tracking-[0.2em] uppercase" style={{ color: accent }}>
                  {page.subheading}
                </span>
              )}
            </div>
            {!compact && (
              <FittedTocList
                body={page.body}
                template={template}
                accent={accent}
                fg={fg}
                muted={muted}
                headingFamily={headingFamily}
                visibilityKey={visibilityKey}
                className="mt-3"
              />
            )}
          </div>
        ) : isCatalogue ? (
          <div className="grid min-h-0 flex-1 grid-cols-[1.4fr_0.6fr] gap-[5%]">
            <div className="flex min-h-0 flex-col">
              <p
                className={compact ? 'text-[5px] uppercase' : 'text-[8px] tracking-[0.22em] uppercase'}
                style={{ color: accent, fontFamily: MONO_FONT }}
              >
                Catalogue Contents
              </p>
              <h2
                style={{ fontFamily: headingFamily }}
                className={compact ? 'mt-1 text-[9px]' : 'mt-1 text-[clamp(1.2rem,2vw,1.65rem)] leading-tight font-normal'}
              >
                {page.heading || 'In This Edition'}
              </h2>
              {!compact && (
                <FittedTocList
                  body={page.body}
                  template={template}
                  accent={accent}
                  fg={fg}
                  muted={muted}
                  headingFamily={headingFamily}
                  visibilityKey={visibilityKey}
                  className="mt-3 border-t pt-2.5"
                  style={{ borderColor: `${accent}50` }}
                />
              )}
            </div>
            <div className="flex min-h-0 flex-col justify-between border-l pl-[10%]" style={{ borderColor: `${accent}35` }}>
              <div className="min-h-0 flex-1 overflow-hidden border bg-white/45 p-1.5" style={{ borderColor: `${accent}40` }}>
                <SmartPlate src={page.imageUrl} alt="" cover className="size-full" />
              </div>
              {!compact && (
                <p className="mt-2 shrink-0 text-[7.5px] uppercase" style={{ color: muted, fontFamily: MONO_FONT }}>
                  {page.subheading}
                </p>
              )}
            </div>
          </div>
        ) : isJournal ? (
          <div className="flex min-h-0 flex-1 flex-col items-center text-center">
            <p className={compact ? 'text-[5px] uppercase' : 'text-[8px] tracking-[0.3em] uppercase'} style={{ color: accent }}>
              {page.kicker || 'Contents'}
            </p>
            <h2
              style={{ fontFamily: headingFamily }}
              className={compact ? 'mt-1 text-[9px]' : 'mt-1.5 text-[clamp(1.1rem,1.8vw,1.45rem)] font-normal'}
            >
              {page.heading || 'In This Edition'}
            </h2>
            {!compact && (
              <FittedTocList
                body={page.body}
                template={template}
                accent={accent}
                fg={fg}
                muted={muted}
                headingFamily={headingFamily}
                visibilityKey={visibilityKey}
                className="mt-4 w-full max-w-[92%]"
              />
            )}
          </div>
        ) : (
          /* Luxury Editorial TOC */
          <div className="grid min-h-0 flex-1 grid-cols-[1.32fr_0.68fr] gap-[5%]">
            <div className="flex min-h-0 flex-col">
              <p className={compact ? 'text-[5px] uppercase' : 'text-[8px] tracking-[0.28em] uppercase'} style={{ color: accent }}>
                {page.kicker || 'Contents'}
              </p>
              <h2
                style={{ fontFamily: headingFamily }}
                className={compact ? 'mt-1 text-[9px] leading-tight' : 'mt-1.5 text-[clamp(1.25rem,2.2vw,1.8rem)] leading-tight font-normal'}
              >
                {page.heading || 'In This Edition'}
              </h2>
              {!compact && page.subheading && (
                <p className="mt-0.5 text-[10px] italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
              {!compact && (
                <FittedTocList
                  body={page.body}
                  template={template}
                  accent={accent}
                  fg={fg}
                  muted={muted}
                  headingFamily={headingFamily}
                  visibilityKey={visibilityKey}
                  className="mt-3 border-t pt-2.5"
                  style={{ borderColor: `${accent}50` }}
                />
              )}
            </div>
            <div className="flex min-h-0 items-end overflow-hidden pb-[3%]">
              <div className="h-[74%] w-full border p-1.5" style={{ borderColor: `${accent}60` }}>
                <SmartPlate src={page.imageUrl} alt="" cover className="size-full" />
              </div>
            </div>
          </div>
        )
      )}

      {/* ==================== FOREWORD / VOICES (4 Distinct Essay Styles) ==================== */}
      {(page.type === 'foreword' || page.type === 'voices') && (
        isAvant ? (
          <div className="flex min-h-0 flex-1 gap-[4.5%]">
            <div className="w-2 shrink-0" style={{ backgroundColor: accent }} />
            <div className="flex min-h-0 flex-1 flex-col">
              <p className={compact ? 'text-[5px] uppercase' : 'text-[8.5px] font-bold tracking-[0.22em] uppercase'} style={{ color: accent }}>
                {page.kicker}
              </p>
              <h2
                style={{ fontFamily: headingFamily }}
                className={`mt-1 ${headlineSizeClass(page.heading, compact, 'lg', template)}`}
              >
                {page.heading}
              </h2>
              {!compact && page.subheading && (
                <p className="mt-1 text-[9.5px] font-bold tracking-[0.12em] uppercase" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
              {!compact && (
                <div className="mt-3.5 flex min-h-0 flex-1 flex-col border-t-2 pt-3.5" style={{ borderColor: fg }}>
                  <FittedEditorialBody
                    text={page.body}
                    scale={bodyScale}
                    emphasisTerms={emphasisTerms}
                    accentColor={accent}
                    isVoices={page.type === 'voices'}
                    visibilityKey={visibilityKey}
                    onOverflowChange={onOverflowChange}
                  />
                  {page.type === 'foreword' && page.artworkMeta && (
                    <ArtworkDossierFooter
                      meta={page.artworkMeta}
                      template={template}
                      accent={accent}
                      muted={muted}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        ) : isCatalogue ? (
          <div className="grid min-h-0 flex-1 grid-cols-[0.34fr_0.66fr] gap-[5%]">
            <div
              className="flex flex-col justify-between border-r pr-[10%] text-[8px]"
              style={{ borderColor: `${accent}40`, color: muted, fontFamily: MONO_FONT }}
            >
              <div className="space-y-3">
                <div>
                  <p className="uppercase" style={{ color: accent }}>Section</p>
                  <p className="mt-0.5 text-current">{page.kicker || 'Essay'}</p>
                </div>
                {page.subheading && (
                  <div>
                    <p className="uppercase" style={{ color: accent }}>
                      {page.artworkMeta ? 'Object' : 'Author'}
                    </p>
                    <p className="mt-0.5 text-current">{page.subheading}</p>
                  </div>
                )}
                {page.artworkMeta?.department && (
                  <div>
                    <p className="uppercase" style={{ color: accent }}>Collection</p>
                    <p className="mt-0.5 text-current">{page.artworkMeta.department}</p>
                  </div>
                )}
                {page.artworkMeta?.culture && (
                  <div>
                    <p className="uppercase" style={{ color: accent }}>Culture</p>
                    <p className="mt-0.5 text-current">{page.artworkMeta.culture}</p>
                  </div>
                )}
              </div>
              {!compact && (
                <p className="uppercase opacity-75">{publication?.issueNumber}</p>
              )}
            </div>
            <div className="flex min-h-0 flex-1 flex-col">
              <h2
                style={{ fontFamily: headingFamily }}
                className={headlineSizeClass(page.heading, compact, 'lg', template)}
              >
                {page.heading}
              </h2>
              {!compact && (
                <div className="mt-3.5 flex min-h-0 flex-1 flex-col border-t pt-3.5" style={{ borderColor: `${accent}45` }}>
                  <FittedEditorialBody
                    text={page.body}
                    scale={bodyScale}
                    indentFollowups
                    emphasisTerms={emphasisTerms}
                    accentColor={accent}
                    isVoices={page.type === 'voices'}
                    visibilityKey={visibilityKey}
                    onOverflowChange={onOverflowChange}
                  />
                </div>
              )}
            </div>
          </div>
        ) : isJournal ? (
          <div className="flex min-h-0 flex-1 flex-col items-center px-[4%]">
            <p className={compact ? 'text-[5px] uppercase' : 'text-[8px] tracking-[0.3em] uppercase'} style={{ color: accent }}>
              {page.kicker}
            </p>
            <h2
              style={{ fontFamily: headingFamily }}
              className={`mt-2 text-center ${headlineSizeClass(page.heading, compact, 'lg', template)}`}
            >
              {page.heading}
            </h2>
            {!compact && page.subheading && (
              <p className="mt-1.5 text-[10px] italic" style={{ color: muted }}>
                {page.subheading}
              </p>
            )}
            {!compact && (
              <span aria-hidden="true" className="my-4 block h-px w-8" style={{ backgroundColor: accent }} />
            )}
            {!compact && (
              <div className="flex min-h-0 w-full max-w-[90%] flex-1 flex-col text-left">
                <FittedEditorialBody
                  text={page.body}
                  scale={bodyScale}
                  visibilityKey={visibilityKey}
                  onOverflowChange={onOverflowChange}
                />
                {page.type === 'foreword' && page.artworkMeta && (
                  <ArtworkDossierFooter
                    meta={page.artworkMeta}
                    template={template}
                    accent={accent}
                    muted={muted}
                  />
                )}
              </div>
            )}
          </div>
        ) : (
          /* Luxury Editorial Foreword / Facing Artwork Essay */
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="shrink-0 text-center">
              <p className={compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.3em] uppercase'} style={{ color: accent }}>
                {page.kicker}
              </p>
              <h2
                style={{ fontFamily: headingFamily }}
                className={`mt-1.5 ${headlineSizeClass(page.heading, compact, 'lg', template)}`}
              >
                {page.heading}
              </h2>
              {!compact && page.subheading && (
                <p className="mt-1 text-[10.5px] italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
            </div>
            {!compact && (
              <div className="mt-4 flex min-h-0 flex-1 flex-col border-t pt-4" style={{ borderColor: `${accent}45` }}>
                <FittedEditorialBody
                  text={page.body}
                  scale={bodyScale}
                  dropCap={page.type === 'foreword' && (!page.isContinuation || Boolean(page.artworkMeta))}
                  dropCapColor={accent}
                  emphasisTerms={emphasisTerms}
                  accentColor={accent}
                  isVoices={page.type === 'voices'}
                  visibilityKey={visibilityKey}
                  className="mx-auto max-w-[94%]"
                  onOverflowChange={onOverflowChange}
                />
              </div>
            )}
            {showForewordQuote && (
              <blockquote
                className="mt-3 shrink-0 border-l-2 pl-3.5 text-[10.5px] leading-relaxed italic"
                style={{ borderColor: accent, color: muted }}
              >
                “{page.quote}”
              </blockquote>
            )}
            {!compact && page.type === 'foreword' && page.artworkMeta && (
              <ArtworkDossierFooter
                meta={page.artworkMeta}
                template={template}
                accent={accent}
                muted={muted}
              />
            )}
          </div>
        )
      )}

      {/* ==================== FULL-BLEED PLATE ==================== */}
      {page.type === 'plate-full' && (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-[3%]">
          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden py-[1%]">
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={displayHeading}
              onOrientation={setImgRatio}
              style={{
                borderColor: isLuxury
                  ? `${accent}75`
                  : isCatalogue
                    ? `${accent}50`
                    : isAvant
                      ? accent
                      : undefined,
              }}
              className={`box-border max-h-full max-w-full ${
                isLuxury
                  ? 'border p-1.5 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.22)]'
                  : isCatalogue
                    ? 'border bg-white/55 p-2 shadow-xs'
                    : isAvant
                      ? 'border-2 p-1'
                      : 'shadow-[0_12px_28px_-14px_rgba(20,18,16,0.2)]'
              }`}
            />
          </div>
          {!compact && (
            <div
              className={`mt-[3.5%] shrink-0 pt-2.5 ${
                isJournal
                  ? 'text-center'
                  : 'grid grid-cols-[1.2fr_0.8fr] items-baseline gap-4 border-t'
              }`}
              style={{ borderColor: isAvant ? accent : `${accent}40` }}
            >
              <div className="min-w-0">
                <p
                  className="text-[8px] tracking-[0.24em] uppercase"
                  style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
                >
                  {page.kicker}
                </p>
                <h3
                  style={{ fontFamily: headingFamily }}
                  className={`mt-0.5 line-clamp-2 leading-snug ${isAvant ? 'text-sm font-extrabold uppercase' : 'text-base font-normal'}`}
                >
                  {displayHeading}
                </h3>
              </div>
              {(page.subheading || page.artworkMeta?.medium) && (
                <p
                  className={`${isJournal ? 'mt-1' : 'text-right'} text-[9.5px] leading-snug ${isCatalogue ? '' : 'italic'}`}
                  style={{ color: muted, fontFamily: isCatalogue ? MONO_FONT : undefined }}
                >
                  {page.subheading || formatCaptionCredits(page.artworkMeta)}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== EDITORIAL PLATE WITHOUT IMAGE -> FULL TYPOGRAPHIC ESSAY PAGE ==================== */}
      {page.type === 'plate-editorial' && !hasPlateImage && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className={`shrink-0 ${isAvant ? 'text-left' : 'text-center'}`}>
            <p
              className={compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.28em] uppercase'}
              style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
            >
              {page.kicker}
            </p>
            <h3
              style={{ fontFamily: headingFamily }}
              className={`mt-1.5 ${headlineSizeClass(displayHeading, compact, 'lg', template)}`}
            >
              {displayHeading}
            </h3>
            {!compact && (page.subheading || page.artworkMeta?.artist) && (
              <p className="mt-1 text-[10px] italic" style={{ color: muted }}>
                {[page.artworkMeta?.artist, page.artworkMeta?.date].filter(Boolean).join(' · ') ||
                  page.subheading}
              </p>
            )}
          </div>
          {!compact && hasBodyText && (
            <div
              className="mt-4 flex min-h-0 flex-1 flex-col border-t pt-4 text-left"
              style={{ borderColor: isAvant ? accent : `${accent}45` }}
            >
              <FittedEditorialBody
                text={page.body}
                scale={bodyScale}
                dropCap={isLuxury}
                dropCapColor={accent}
                emphasisTerms={emphasisTerms}
                accentColor={accent}
                visibilityKey={visibilityKey}
                onOverflowChange={onOverflowChange}
              />
            </div>
          )}
          {!compact && page.artworkMeta && (
            <ArtworkDossierFooter
              meta={page.artworkMeta}
              template={template}
              accent={accent}
              muted={muted}
            />
          )}
        </div>
      )}

      {/* ==================== EDITORIAL PLATE (4 Radically Distinct Layouts — Zero Image/Text Overlap) ==================== */}
      {page.type === 'plate-editorial' && hasPlateImage && isAvant && (
        /* AVANT-GARDE PLATE: Bold Swiss Poster Grid (Alternates Obsidian Black & Stark Chalk + Vermilion Blocks) */
        <div className="flex min-h-0 flex-1 flex-col gap-[3%]">
          <div className="flex shrink-0 items-start justify-between gap-3">
            <h3
              style={{ fontFamily: headingFamily }}
              className={`min-w-0 flex-1 ${headlineSizeClass(displayHeading, compact, 'lg', template)}`}
            >
              {displayHeading}
            </h3>
            {!compact && (
              <span
                className="shrink-0 px-2 py-1 text-[8px] font-bold tracking-[0.18em] uppercase"
                style={{ backgroundColor: accent, color: '#f6f4ef' }}
              >
                {page.kicker || `PL.${String(pageNumber).padStart(2, '0')}`}
              </span>
            )}
          </div>

          <div
            className={`relative flex min-h-0 items-center justify-center overflow-hidden border-2 p-1.5 ${
              hasBodyText ? 'flex-[1.02]' : 'flex-1'
            }`}
            style={{ borderColor: avantDarkPage ? accent : fg }}
          >
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={displayHeading}
              onOrientation={setImgRatio}
              className="h-full w-full object-contain"
            />
          </div>

          {!compact && (
            <div className={`flex min-h-0 flex-col overflow-hidden ${hasBodyText ? 'flex-[0.98]' : 'shrink-0'}`}>
              {hasBodyText && (
                <FittedEditorialBody
                  text={page.body}
                  scale={bodyScale}
                  visibilityKey={visibilityKey}
                  onOverflowChange={onOverflowChange}
                />
              )}
              <div
                className="mt-2 flex shrink-0 items-center justify-between gap-2 border-t-2 pt-1.5 text-[8.5px] font-bold tracking-[0.1em] uppercase"
                style={{ borderColor: accent }}
              >
                <span className="truncate">
                  {[page.artworkMeta?.artist, page.artworkMeta?.date].filter(Boolean).join(' / ') ||
                    page.subheading}
                </span>
                {page.artworkMeta?.medium && (
                  <span className="truncate text-right font-normal opacity-80">
                    {page.artworkMeta.medium}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {page.type === 'plate-editorial' && hasPlateImage && isCatalogue && (
        /* MUSEUM CATALOGUE PLATE: Archival Specimen Plate + Structured Monospace Metadata Table */
        <div className="flex min-h-0 flex-1 flex-col gap-[3%]">
          <div className={`relative flex min-h-0 items-center justify-center overflow-hidden ${hasBodyText ? 'flex-[1.02]' : 'flex-1'}`}>
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={displayHeading}
              onOrientation={setImgRatio}
              style={{ borderColor: `${accent}50` }}
              className="box-border max-h-full max-w-full border bg-white/60 p-2"
            />
          </div>

          {!compact && (
            <div
              className={`flex min-h-0 flex-col overflow-hidden border-t-2 pt-2.5 ${hasBodyText ? 'flex-[0.98]' : 'shrink-0'}`}
              style={{ borderColor: accent }}
            >
              <div className="mb-2 grid shrink-0 grid-cols-[1.15fr_0.85fr] items-start gap-3">
                <div className="min-w-0">
                  <p className="text-[7.5px] tracking-[0.2em] uppercase" style={{ color: accent, fontFamily: MONO_FONT }}>
                    {page.kicker || `CAT. ${String(pageNumber).padStart(2, '0')}`}
                  </p>
                  <h3
                    style={{ fontFamily: headingFamily }}
                    className={`mt-0.5 ${headlineSizeClass(displayHeading, compact, 'lg', template)}`}
                  >
                    {displayHeading}
                  </h3>
                </div>
                <dl
                  className="space-y-0.5 border-l pl-2.5 text-[8px] leading-snug"
                  style={{ borderColor: `${accent}40`, fontFamily: MONO_FONT, color: muted }}
                >
                  {page.artworkMeta?.artist && (
                    <div className="truncate">
                      <dt className="inline uppercase" style={{ color: accent }}>Artist: </dt>
                      <dd className="inline">{page.artworkMeta.artist}</dd>
                    </div>
                  )}
                  {page.artworkMeta?.date && (
                    <div className="truncate">
                      <dt className="inline uppercase" style={{ color: accent }}>Date: </dt>
                      <dd className="inline">{page.artworkMeta.date}</dd>
                    </div>
                  )}
                  {page.artworkMeta?.medium && (
                    <div className="truncate">
                      <dt className="inline uppercase" style={{ color: accent }}>Medium: </dt>
                      <dd className="inline">{page.artworkMeta.medium}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {hasBodyText && (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-t pt-2" style={{ borderColor: `${accent}30` }}>
                  <FittedEditorialBody
                    text={page.body}
                    scale={bodyScale}
                    emphasisTerms={emphasisTerms}
                    accentColor={accent}
                    isVoices={page.type === 'voices'}
                    visibilityKey={visibilityKey}
                    onOverflowChange={onOverflowChange}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {page.type === 'plate-editorial' && hasPlateImage && isJournal && (
        /* CONTEMPORARY JOURNAL PLATE: Kinfolk / Cereal Serene Unframed Floating Plate + Quiet Centered Type */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-[3.5%] text-center">
          <div className={`relative flex min-h-0 w-[86%] items-center justify-center overflow-hidden ${hasBodyText ? 'flex-[1.06]' : 'flex-1'}`}>
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={displayHeading}
              onOrientation={setImgRatio}
              className="max-h-full max-w-full"
            />
          </div>

          {!compact && (
            <div className={`flex min-h-0 w-full max-w-[90%] flex-col items-center overflow-hidden ${hasBodyText ? 'flex-[0.94]' : 'shrink-0'}`}>
              <span aria-hidden="true" className="mb-2 block h-px w-8 shrink-0" style={{ backgroundColor: accent }} />
              <h3
                style={{ fontFamily: headingFamily }}
                className={`shrink-0 ${headlineSizeClass(displayHeading, compact, 'lg', template)}`}
              >
                {displayHeading}
              </h3>
              <p className="mt-1 shrink-0 text-[9.5px] italic" style={{ color: muted }}>
                {[page.artworkMeta?.artist, page.artworkMeta?.date].filter(Boolean).join(' · ') ||
                  page.subheading}
              </p>

              {hasBodyText && (
                <FittedEditorialBody
                  text={page.body}
                  scale={bodyScale}
                  emphasisTerms={emphasisTerms}
                  accentColor={accent}
                  visibilityKey={visibilityKey}
                  className="mt-2.5 w-full text-center"
                  onOverflowChange={onOverflowChange}
                />
              )}

              {page.artworkMeta?.medium && (
                <p className="mt-2 shrink-0 text-[8px] tracking-[0.12em] uppercase" style={{ color: accent }}>
                  {page.artworkMeta.medium}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {page.type === 'plate-editorial' && hasPlateImage && isLuxury && (
        /* LUXURY EDITORIAL PLATE: Bounded Modern Cobalt-Framed Artwork + High-Contrast Bodoni Monograph Layout */
        isLandscape || page.layout === 'monograph-spread' || page.layout === 'centered-plate' ? (
          <div className="flex min-h-0 flex-1 flex-col gap-[3.5%]">
            <div className={`relative flex min-h-0 items-center justify-center overflow-hidden ${hasBodyText ? 'flex-[1.02]' : 'flex-1'}`}>
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={displayHeading}
                onOrientation={setImgRatio}
                style={{ borderColor: `${accent}75` }}
                className="box-border max-h-full max-w-full border p-1.5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.22)]"
              />
            </div>

            {!compact && (
              <div className={`flex min-h-0 flex-col overflow-hidden text-center ${hasBodyText ? 'flex-[0.98]' : 'shrink-0'}`}>
                <p className="shrink-0 text-[8px] tracking-[0.3em] uppercase" style={{ color: accent }}>
                  {page.kicker}
                </p>
                <h3
                  style={{ fontFamily: headingFamily }}
                  className={`mt-1 shrink-0 ${headlineSizeClass(displayHeading, compact, 'lg', template)}`}
                >
                  {displayHeading}
                </h3>
                <p className="mt-1 shrink-0 text-[10px] italic" style={{ color: muted }}>
                  {[page.artworkMeta?.artist, page.artworkMeta?.date].filter(Boolean).join(' · ') ||
                    page.subheading}
                </p>
                {hasBodyText && (
                  <div className="mt-2.5 flex min-h-0 flex-1 flex-col overflow-hidden border-t pt-2.5 text-left" style={{ borderColor: `${accent}45` }}>
                    <FittedEditorialBody
                      text={page.body}
                      scale={bodyScale}
                      visibilityKey={visibilityKey}
                      onOverflowChange={onOverflowChange}
                    />
                  </div>
                )}
                {page.artworkMeta?.medium && (
                  <p className="mt-2 shrink-0 truncate text-[8.5px] tracking-wide" style={{ color: muted }}>
                    {page.artworkMeta.medium}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Luxury Portrait Split — strictly bounded image column so image NEVER crosses into text */
          <div
            className={`grid min-h-0 flex-1 gap-[5.5%] ${
              page.layout === 'asymmetric-right'
                ? 'grid-cols-[0.96fr_1.04fr]'
                : 'grid-cols-[1.04fr_0.96fr]'
            }`}
          >
            <div
              className={`relative flex min-h-0 items-center justify-center overflow-hidden ${
                page.layout === 'asymmetric-right' ? 'order-2' : 'order-1'
              }`}
            >
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={displayHeading}
                onOrientation={setImgRatio}
                style={{ borderColor: `${accent}75` }}
                className="box-border max-h-full max-w-full border p-1.5 shadow-[0_14px_32px_-16px_rgba(15,23,42,0.22)]"
              />
            </div>

            <div
              className={`flex min-h-0 flex-col overflow-hidden ${
                page.layout === 'asymmetric-right' ? 'order-1' : 'order-2'
              } ${hasBodyText ? '' : 'justify-end'}`}
            >
              <div className="shrink-0">
                <p className="text-[8px] tracking-[0.28em] uppercase" style={{ color: accent }}>
                  {page.kicker}
                </p>
                <h3
                  style={{ fontFamily: headingFamily }}
                  className={`mt-1.5 ${headlineSizeClass(displayHeading, compact, 'lg', template)}`}
                >
                  {displayHeading}
                </h3>
                <p className="mt-1 text-[10px] italic" style={{ color: muted }}>
                  {[page.artworkMeta?.artist, page.artworkMeta?.date].filter(Boolean).join(' · ') ||
                    page.subheading}
                </p>
              </div>

              {!compact && hasBodyText && (
                <FittedEditorialBody
                  text={page.body}
                  scale={bodyScale}
                  emphasisTerms={emphasisTerms}
                  accentColor={accent}
                  visibilityKey={visibilityKey}
                  className="mt-3 border-t pt-3"
                  style={{ borderColor: `${accent}45` }}
                  onOverflowChange={onOverflowChange}
                />
              )}

              {!compact && page.artworkMeta?.medium && (
                <p className="mt-2.5 shrink-0 border-t pt-2 text-[8.5px]" style={{ borderColor: `${accent}35`, color: muted }}>
                  {page.artworkMeta.medium}
                </p>
              )}
            </div>
          </div>
        )
      )}

      {/* ==================== DIPTYCH — Bold Staggered Asymmetric 2-Row Composition (~3x Larger Plates!) ==================== */}
      {page.type === 'diptych' && (
        <div className="flex min-h-0 flex-1 flex-col gap-[3%]">
          {/* Short Shared Department or "Curated Pairing" Heading */}
          <div className={`shrink-0 ${isLuxury || isJournal ? 'text-center' : 'flex items-baseline justify-between gap-2'}`}>
            <div>
              <p
                className={compact ? 'text-[5px] uppercase' : 'text-[8px] tracking-[0.24em] uppercase'}
                style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
              >
                {page.kicker}
              </p>
              <h3
                style={{ fontFamily: headingFamily }}
                className={`mt-0.5 ${headlineSizeClass(displayHeading, compact, 'lg', template)}`}
              >
                {displayHeading}
              </h3>
            </div>
            {isAvant && !compact && (
              <span className="h-1.5 w-10 shrink-0" style={{ backgroundColor: accent }} />
            )}
          </div>

          {/* Upper Asymmetric Band: Large Plate A (68% width) on Left + Its Own Caption Column on Right */}
          <div
            className={`grid min-h-0 flex-1 grid-cols-[1.42fr_0.58fr] items-center gap-[4%] overflow-hidden ${
              isAvant ? 'border-2 border-[#101010] bg-[#f6f4ef] p-2 text-[#101010]' : ''
            }`}
          >
            <div className="relative flex h-full min-h-0 w-full items-center justify-start overflow-hidden">
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={splitEditorialTitle(page.artworkMeta?.title || '').displayTitle}
                style={{
                  borderColor: isLuxury
                    ? `${accent}75`
                    : isCatalogue
                      ? `${accent}50`
                      : undefined,
                }}
                className={`box-border max-h-full max-w-full ${
                  isLuxury
                    ? 'border p-1 shadow-[0_12px_26px_-14px_rgba(15,23,42,0.24)]'
                    : isCatalogue
                      ? 'border bg-white/60 p-1.5'
                      : isAvant
                        ? ''
                        : 'shadow-[0_10px_22px_-14px_rgba(20,18,16,0.22)]'
                }`}
              />
            </div>

            {!compact && page.artworkMeta && (
              <div
                className="flex min-h-0 flex-col justify-start self-stretch overflow-hidden border-l pl-3 pt-1"
                style={{ borderColor: isAvant ? accent : `${accent}45` }}
              >
                <p
                  className="text-[7.5px] tracking-[0.2em] uppercase"
                  style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
                >
                  {isCatalogue ? 'FIG. A' : isAvant ? '01' : 'I'}
                </p>
                <p
                  style={{ fontFamily: headingFamily }}
                  className={`mt-1 line-clamp-3 leading-snug ${isAvant ? 'text-[10.5px] font-bold uppercase' : 'text-[11.5px] font-normal'}`}
                >
                  {splitEditorialTitle(page.artworkMeta.title).displayTitle}
                </p>
                {(page.artworkMeta.artist || page.artworkMeta.date) && (
                  <p
                    className={`mt-1.5 text-[9px] leading-snug ${isCatalogue || isAvant ? '' : 'italic'}`}
                    style={{
                      color: isAvant ? '#101010b8' : muted,
                      fontFamily: isCatalogue ? MONO_FONT : undefined,
                    }}
                  >
                    {[page.artworkMeta.artist, page.artworkMeta.date].filter(Boolean).join(' · ')}
                  </p>
                )}
                {page.artworkMeta.medium && (
                  <p
                    className="mt-1 line-clamp-2 text-[8px] leading-snug"
                    style={{
                      color: isAvant ? '#1010108c' : muted,
                      fontFamily: isCatalogue ? MONO_FONT : undefined,
                    }}
                  >
                    {page.artworkMeta.medium}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Lower Asymmetric Band: Plate B's Caption Column on Left + Large Plate B (68% width) on Right */}
          <div
            className={`grid min-h-0 flex-1 grid-cols-[0.58fr_1.42fr] items-center gap-[4%] overflow-hidden ${
              isAvant ? 'border-2 border-[#101010] bg-[#101010] p-2 text-[#f6f4ef]' : ''
            }`}
          >
            {!compact && page.secondaryArtworkMeta ? (
              <div
                className="flex min-h-0 flex-col justify-end self-stretch overflow-hidden border-r pr-3 pb-1 text-right"
                style={{ borderColor: isAvant ? accent : `${accent}45` }}
              >
                <p
                  className="text-[7.5px] tracking-[0.2em] uppercase"
                  style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
                >
                  {isCatalogue ? 'FIG. B' : isAvant ? '02' : 'II'}
                </p>
                <p
                  style={{ fontFamily: headingFamily }}
                  className={`mt-1 line-clamp-3 leading-snug ${isAvant ? 'text-[10.5px] font-bold uppercase' : 'text-[11.5px] font-normal'}`}
                >
                  {splitEditorialTitle(page.secondaryArtworkMeta.title).displayTitle}
                </p>
                {(page.secondaryArtworkMeta.artist || page.secondaryArtworkMeta.date) && (
                  <p
                    className={`mt-1.5 text-[9px] leading-snug ${isCatalogue || isAvant ? '' : 'italic'}`}
                    style={{
                      color: isAvant ? '#f6f4efb8' : muted,
                      fontFamily: isCatalogue ? MONO_FONT : undefined,
                    }}
                  >
                    {[page.secondaryArtworkMeta.artist, page.secondaryArtworkMeta.date]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {page.secondaryArtworkMeta.medium && (
                  <p
                    className="mt-1 line-clamp-2 text-[8px] leading-snug"
                    style={{
                      color: isAvant ? '#f6f4ef94' : muted,
                      fontFamily: isCatalogue ? MONO_FONT : undefined,
                    }}
                  >
                    {page.secondaryArtworkMeta.medium}
                  </p>
                )}
              </div>
            ) : (
              <div />
            )}

            <div className="relative flex h-full min-h-0 w-full items-center justify-end overflow-hidden">
              <SmartPlate
                src={page.secondaryImageUrlLarge || page.secondaryImageUrl}
                alt={splitEditorialTitle(page.secondaryArtworkMeta?.title || '').displayTitle}
                style={{
                  borderColor: isLuxury
                    ? `${accent}75`
                    : isCatalogue
                      ? `${accent}50`
                      : isAvant
                        ? accent
                        : undefined,
                }}
                className={`box-border max-h-full max-w-full ${
                  isLuxury
                    ? 'border p-1 shadow-[0_12px_26px_-14px_rgba(15,23,42,0.24)]'
                    : isCatalogue
                      ? 'border bg-white/60 p-1.5'
                      : isAvant
                        ? 'border p-0.5'
                        : 'shadow-[0_10px_22px_-14px_rgba(20,18,16,0.22)]'
                }`}
              />
            </div>
          </div>

          {!compact && hasBodyText && (
            <div
              className="flex min-h-0 flex-[0.42] flex-col overflow-hidden border-t pt-2"
              style={{ borderColor: `${accent}40` }}
            >
              <FittedEditorialBody
                text={effectiveBody}
                scale="compact"
                emphasisTerms={emphasisTerms}
                accentColor={accent}
                visibilityKey={visibilityKey}
                onOverflowChange={onOverflowChange}
              />
            </div>
          )}
        </div>
      )}

      {/* ==================== PULL QUOTE (4 Distinct Quote Treatments) ==================== */}
      {page.type === 'quote' && (
        <div
          className={`flex min-h-0 flex-1 flex-col justify-center ${
            isAvant ? 'items-start px-[4%] text-left' : 'items-center px-[9%] text-center'
          }`}
        >
          {isAvant ? (
            <span aria-hidden="true" className="mb-4 block h-2 w-14" style={{ backgroundColor: accent }} />
          ) : isJournal ? (
            <span aria-hidden="true" className="mb-5 block size-1.5 rounded-full" style={{ backgroundColor: accent }} />
          ) : isLuxury ? (
            <span
              aria-hidden="true"
              style={{ fontFamily: headingFamily, color: accent }}
              className={compact ? 'text-xs' : 'mb-2 text-5xl leading-none'}
            >
              “
            </span>
          ) : (
            <span aria-hidden="true" className="mb-4 block h-1 w-16 border-t border-b" style={{ borderColor: accent }} />
          )}

          <blockquote
            style={{ fontFamily: headingFamily }}
            className={
              compact
                ? 'line-clamp-3 text-[8px] italic'
                : isAvant
                  ? 'text-[clamp(1.25rem,2.4vw,1.9rem)] leading-[1.15] font-extrabold uppercase'
                  : isJournal
                    ? 'text-[clamp(1rem,1.8vw,1.45rem)] leading-relaxed font-normal italic'
                    : 'text-[clamp(1.2rem,2.3vw,1.8rem)] leading-relaxed font-normal italic'
            }
          >
            {isAvant ? page.quote || page.heading : `“${page.quote || page.heading}”`}
          </blockquote>

          {!compact && page.quoteAuthor && (
            <p
              className="mt-5 text-[9px] tracking-[0.26em] uppercase"
              style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
            >
              — {page.quoteAuthor}
            </p>
          )}
        </div>
      )}

      {/* ==================== COLOPHON (Rich Monograph Closing Dossier — Never Empty) ==================== */}
      {page.type === 'colophon' && (() => {
        const featuredArtists = [
          ...new Set(
            (publication?.pages || [])
              .flatMap((p) => [p?.artworkMeta?.artist, p?.secondaryArtworkMeta?.artist])
              .map((a) => String(a || '').trim())
              .filter(Boolean)
          ),
        ];
        const plateCount = (publication?.pages || []).filter(
          (p) => p?.type === 'plate-full' || p?.type === 'plate-editorial' || p?.type === 'diptych'
        ).length;
        return (
          <div
            className={`flex min-h-0 flex-1 flex-col justify-between ${
              isAvant ? 'items-start px-[4%] text-left' : 'items-center px-[7%] text-center'
            }`}
          >
            <div className="shrink-0">
              <p
                className={compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.28em] uppercase'}
                style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
              >
                {page.kicker || 'Colophon'}
              </p>
              <h3
                style={{ fontFamily: headingFamily }}
                className={
                  compact
                    ? 'mt-1 text-[8px]'
                    : isAvant
                      ? 'mt-2 text-2xl font-extrabold uppercase'
                      : 'mt-2 text-2xl font-normal'
                }
              >
                {page.heading || publication?.title}
              </h3>
              {!compact && page.subheading && (
                <p className="mt-1 text-xs italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
            </div>

            {!compact && (
              <div
                className={`my-4 flex min-h-0 w-full max-w-md flex-1 flex-col justify-center gap-4 border-t border-b py-4 ${
                  isAvant ? 'border-t-2 border-b-2 text-left' : 'text-center'
                }`}
                style={{ borderColor: isAvant ? accent : `${accent}40` }}
              >
                <div className="flex min-h-0 flex-col overflow-hidden" style={{ color: fg }}>
                  <FittedEditorialBody
                    text={page.body}
                    scale={bodyScale}
                    emphasisTerms={emphasisTerms}
                    accentColor={accent}
                    isVoices={page.type === 'voices'}
                    visibilityKey={visibilityKey}
                    onOverflowChange={onOverflowChange}
                  />
                </div>

                {featuredArtists.length > 0 && (
                  <div className="shrink-0">
                    <p
                      className="text-[7.5px] tracking-[0.24em] uppercase"
                      style={{ color: accent, fontFamily: isCatalogue ? MONO_FONT : undefined }}
                    >
                      Featured Artists
                    </p>
                    <p className="mt-1 text-[9.5px] leading-relaxed" style={{ color: fg }}>
                      {featuredArtists.slice(0, 8).join(' · ')}
                    </p>
                  </div>
                )}

                <dl
                  className={`grid shrink-0 grid-cols-2 gap-x-4 gap-y-1.5 border-t pt-3 text-[8.5px] ${
                    isAvant ? 'text-left' : 'text-left'
                  }`}
                  style={{
                    borderColor: `${accent}28`,
                    color: muted,
                    fontFamily: isCatalogue ? MONO_FONT : undefined,
                  }}
                >
                  <div>
                    <dt className="uppercase opacity-75" style={{ color: accent }}>Editor</dt>
                    <dd className="mt-0.5 truncate">{publication?.editorName || 'Curator'}</dd>
                  </div>
                  <div>
                    <dt className="uppercase opacity-75" style={{ color: accent }}>Direction</dt>
                    <dd className="mt-0.5 truncate capitalize">
                      {String(template).replace('-', ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="uppercase opacity-75" style={{ color: accent }}>Sequence</dt>
                    <dd className="mt-0.5 truncate">
                      {publication?.pages?.length || 0} Pages · {plateCount} Plates
                    </dd>
                  </div>
                  <div>
                    <dt className="uppercase opacity-75" style={{ color: accent }}>Sources</dt>
                    <dd className="mt-0.5 truncate">The Met · Wikidata · Wikipedia</dd>
                  </div>
                </dl>
              </div>
            )}

            {!compact && publication?.printSpec && (
              <p
                className="shrink-0 text-[8px] tracking-[0.2em] uppercase"
                style={{
                  color: muted,
                  fontFamily: isCatalogue ? MONO_FONT : undefined,
                }}
              >
                {publication.printSpec.pageSize} · {publication.printSpec.colorProfile} ·{' '}
                {publication.printSpec.bleedMm}mm Bleed
              </p>
            )}
          </div>
        );
      })()}

      {/* ==================== FOLIO FOOTER (4 Distinct Styles) ==================== */}
      {page.type !== 'cover' && !compact && (
        isAvant ? (
          <div className="mt-[2.5%] flex shrink-0 items-baseline justify-between border-t-2 pt-1.5" style={{ borderColor: avantDarkPage ? `${fg}35` : fg }}>
            <span className="text-[8px] font-bold tracking-[0.2em] uppercase opacity-70">
              {publication?.issueNumber || 'PRESS'}
            </span>
            <span className="text-[12px] font-extrabold" style={{ color: accent, fontFamily: headingFamily }}>
              {String(pageNumber).padStart(2, '0')}
            </span>
          </div>
        ) : isCatalogue ? (
          <div
            className="mt-[2.5%] flex shrink-0 items-center justify-between border-t pt-1.5 text-[7.5px] tracking-[0.18em] uppercase"
            style={{ borderColor: `${accent}45`, color: accent, fontFamily: MONO_FONT }}
          >
            <span>{publication?.issueNumber || 'MONOGRAPH'}</span>
            <span>FOLIO {String(pageNumber).padStart(2, '0')}</span>
          </div>
        ) : isJournal ? (
          <div className="mt-[3%] flex shrink-0 items-center justify-center text-[8px] tracking-[0.28em]" style={{ color: muted }}>
            <span>{String(pageNumber).padStart(2, '0')}</span>
          </div>
        ) : (
          <div className="mt-[2.5%] flex shrink-0 items-center justify-center gap-3 text-[8.5px] tracking-[0.24em]" style={{ color: accent }}>
            <span className="h-px w-6" style={{ backgroundColor: `${accent}60` }} />
            <span>{String(pageNumber).padStart(2, '0')}</span>
            <span className="h-px w-6" style={{ backgroundColor: `${accent}60` }} />
          </div>
        )
      )}
    </div>
  );
}
