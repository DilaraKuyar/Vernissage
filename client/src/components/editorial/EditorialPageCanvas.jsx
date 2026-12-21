// Vogue / Kinfolk / Museum Monograph editorial page renderer.
// Adapts automatically to each artwork's natural aspect ratio (landscape vs portrait):
// - NEVER traps a horizontal painting in a skinny vertical gray box!
// - ZERO ugly gray mat boxes — artwork breathes directly on fine archival paper with asymmetric grids,
//   off-axis compositions, staggered diptychs, dramatic full-bleed plates, and 3-column monograph spreads.
import { useState } from 'react';
import { apiAssetUrl } from '../../api/collection.js';
import {
  BODY_FONTS,
  HEADING_FONTS,
  pageAspectRatio,
} from '../../utils/editorialTemplates.js';

function SmartPlate({ src, alt = '', cover = false, className = '', onOrientation }) {
  if (!src) {
    return (
      <div
        className={`flex items-center justify-center border border-current/15 text-[10px] tracking-[0.22em] uppercase opacity-45 ${className}`}
      >
        No plate
      </div>
    );
  }
  return (
    <img
      src={apiAssetUrl(src)}
      alt={alt}
      loading="lazy"
      draggable={false}
      onLoad={(e) => {
        if (!onOrientation) return;
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        if (w && h) onOrientation(w / h);
      }}
      className={`${cover ? 'object-cover' : 'object-contain'} ${className}`}
    />
  );
}

// Responsive display headline size so long titles never swallow an entire column
function headlineSizeClass(text = '', compact = false, base = 'lg') {
  if (compact) return 'line-clamp-2 text-[8px] leading-tight';
  const len = (text || '').length;
  if (base === 'cover') {
    if (len > 48) return 'text-[clamp(1.2rem,2.3vw,1.9rem)] leading-[1.08]';
    return 'text-[clamp(1.5rem,3.1vw,2.55rem)] leading-[1.04]';
  }
  if (len > 75) return 'text-[clamp(0.95rem,1.45vw,1.25rem)] leading-[1.2]';
  if (len > 42) return 'text-[clamp(1.1rem,1.8vw,1.5rem)] leading-[1.14]';
  return 'text-[clamp(1.35rem,2.3vw,2.05rem)] leading-[1.08]';
}

export default function EditorialPageCanvas({
  page,
  pageNumber = 1,
  publication,
  showPrintGuides = false,
  compact = false,
  className = '',
}) {
  // Detected natural aspect ratio (width / height) of the primary image so landscape artworks
  // automatically take wide asymmetric editorial bands instead of being squished into tall columns.
  const [imgRatio, setImgRatio] = useState(null);

  const palette = publication?.palette || {
    paper: '#fbf9f5',
    ink: '#141210',
    accent: '#a6844e',
    muted: '#6b6258',
  };
  const typography = publication?.typography || {
    headingFont: 'playfair',
    bodyFont: 'inter',
    scale: 'classic',
  };
  const overrides = page?.styleOverrides || {};

  const bg = overrides.background || palette.paper;
  const fg = overrides.textColor || palette.ink;
  const accent = overrides.accentColor || palette.accent;
  const muted = overrides.textColor ? `${overrides.textColor}b3` : palette.muted;

  const headingFamily =
    HEADING_FONTS[overrides.headingFont || typography.headingFont]?.css ||
    HEADING_FONTS.playfair.css;
  const bodyFamily =
    BODY_FONTS[overrides.bodyFont || typography.bodyFont]?.css || BODY_FONTS.inter.css;

  const scaleClass =
    typography.scale === 'generous'
      ? 'text-[12px] leading-[1.66]'
      : typography.scale === 'compact'
        ? 'text-[10.5px] leading-[1.52]'
        : 'text-[11.2px] leading-[1.6]';

  const alignClass =
    overrides.textAlign === 'center'
      ? 'text-center'
      : overrides.textAlign === 'right'
        ? 'text-right'
        : 'text-left';

  const ratio = pageAspectRatio(publication?.printSpec?.pageSize);
  const pad = compact ? 'p-2.5' : 'p-[7%]';
  const paragraphs = (page?.body || '').split(/\n{2,}/).filter(Boolean);
  const isLandscape = imgRatio !== null && imgRatio > 1.12;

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
      {/* Optional Print Bleed & Safe Margin Guides */}
      {showPrintGuides && !compact && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2%] z-30 border border-dashed border-terracotta/55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[7%] z-30 border border-dotted border-slate-blue/45"
          />
        </>
      )}

      {/* Running Header on Interior Pages (quiet hairline + spaced caps) */}
      {page.type !== 'cover' && !compact && (
        <div
          className="mb-[4%] flex shrink-0 items-center justify-between border-b pb-1.5 text-[8.5px] tracking-[0.24em] uppercase"
          style={{ borderColor: `${accent}45`, color: muted }}
        >
          <span className="truncate">{publication?.title || 'Vernissage'}</span>
          <span className="shrink-0">{page.kicker || publication?.issueNumber}</span>
        </div>
      )}

      {/* COVER — Asymmetric Vogue / Monograph Cover */}
      {page.type === 'cover' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-baseline justify-between gap-2 pb-[3%]">
            <span
              className={
                compact
                  ? 'text-[6px] tracking-[0.28em] uppercase'
                  : 'text-[11px] font-medium tracking-[0.38em] uppercase'
              }
              style={{ color: accent }}
            >
              Vernissage
            </span>
            {!compact && page.kicker && (
              <span className="text-[8.5px] tracking-[0.22em] uppercase" style={{ color: muted }}>
                {page.kicker}
              </span>
            )}
          </div>

          <div
            className={`relative min-h-0 flex-1 overflow-hidden ${
              page.layout === 'avant-collage' ? 'ml-[12%] my-[2%]' : ''
            }`}
          >
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.heading}
              cover
              className="size-full"
            />
          </div>

          <div className="pt-[4.5%]">
            <h2
              style={{ fontFamily: headingFamily }}
              className={`font-normal tracking-tight ${headlineSizeClass(
                page.heading || publication?.title,
                compact,
                'cover'
              )}`}
            >
              {page.heading || publication?.title}
            </h2>
            {!compact && (
              <div className="mt-2.5 flex items-end justify-between gap-4 border-t pt-2.5" style={{ borderColor: `${accent}45` }}>
                <p className="line-clamp-2 max-w-[68%] text-[11px] italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
                {(publication?.editorName || page.quoteAuthor) && (
                  <p
                    className="shrink-0 text-[8.5px] tracking-[0.22em] uppercase"
                    style={{ color: accent }}
                  >
                    Ed. {publication?.editorName || page.quoteAuthor}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TABLE OF CONTENTS — Asymmetric Index + Offset Plate */}
      {page.type === 'toc' && (
        <div className="grid min-h-0 flex-1 grid-cols-[1.25fr_0.75fr] gap-[6%]">
          <div className="flex min-h-0 flex-col">
            <p
              className={compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.26em] uppercase'}
              style={{ color: accent }}
            >
              {page.kicker || 'Contents'}
            </p>
            <h2
              style={{ fontFamily: headingFamily }}
              className={
                compact
                  ? 'mt-1 text-[9px] leading-tight'
                  : 'mt-2 text-[clamp(1.3rem,2.4vw,1.95rem)] leading-tight font-normal'
              }
            >
              {page.heading || 'In This Edition'}
            </h2>
            {!compact && page.subheading && (
              <p className="mt-1 text-[11px] italic" style={{ color: muted }}>
                {page.subheading}
              </p>
            )}
            {!compact && (
              <ul
                className="mt-5 space-y-1.5 overflow-hidden border-t pt-4 text-[10.5px]"
                style={{ borderColor: `${accent}40` }}
              >
                {(page.body || '')
                  .split('\n')
                  .filter(Boolean)
                  .slice(0, 14)
                  .map((line, i) => (
                    <li key={i} className="truncate border-b border-current/8 pb-1.5">
                      {line}
                    </li>
                  ))}
              </ul>
            )}
          </div>
          <div className="flex min-h-0 items-end overflow-hidden pb-[8%]">
            <SmartPlate src={page.imageUrl} alt="" cover className="h-[72%] w-full" />
          </div>
        </div>
      )}

      {/* FOREWORD / VOICES — Asymmetric Editorial Essay */}
      {(page.type === 'foreword' || page.type === 'voices') && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="grid grid-cols-[0.36fr_0.64fr] items-end gap-[5%]">
            <div>
              <p
                className={compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.26em] uppercase'}
                style={{ color: accent }}
              >
                {page.kicker}
              </p>
              {!compact && page.subheading && (
                <p className="mt-1.5 text-[10.5px] italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
            </div>
            <h2
              style={{ fontFamily: headingFamily }}
              className={
                compact
                  ? 'text-[9px] leading-tight'
                  : 'text-[clamp(1.3rem,2.5vw,2.05rem)] leading-[1.08] font-normal'
              }
            >
              {page.heading}
            </h2>
          </div>

          {!compact && (
            <div
              className={`mt-6 min-h-0 flex-1 overflow-hidden border-t pt-5 ${scaleClass} ${
                page.layout === 'editorial-columns' ? 'columns-2 gap-6' : 'ml-[12%] max-w-[88%]'
              }`}
              style={{ borderColor: `${accent}35` }}
            >
              {paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={`mb-3 break-inside-avoid ${
                    idx === 0 && page.type === 'foreword'
                      ? 'first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-4xl first-letter:leading-[0.82]'
                      : ''
                  }`}
                >
                  {para}
                </p>
              ))}
            </div>
          )}
          {!compact && page.quote && page.type === 'foreword' && (
            <blockquote
              className="mt-auto ml-[12%] border-l-2 pl-3.5 text-[11px] italic"
              style={{ borderColor: accent, color: muted }}
            >
              “{page.quote}”
            </blockquote>
          )}
        </div>
      )}

      {/* FULL-BLEED PLATE — Dramatic Gallery Plate with Quiet Asymmetric Caption */}
      {page.type === 'plate-full' && (
        <div className="flex min-h-0 flex-1 flex-col justify-between">
          <div className="flex min-h-0 flex-1 items-center justify-center py-[2%]">
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.heading}
              onOrientation={setImgRatio}
              className="max-h-full max-w-full shadow-[0_14px_34px_-14px_rgba(20,18,16,0.28)]"
            />
          </div>
          {!compact && (
            <div
              className="mt-[4%] grid grid-cols-[1.2fr_0.8fr] items-baseline gap-4 border-t pt-2.5"
              style={{ borderColor: `${accent}35` }}
            >
              <div className="min-w-0">
                <p className="text-[8.5px] tracking-[0.24em] uppercase" style={{ color: accent }}>
                  {page.kicker}
                </p>
                <h3
                  style={{ fontFamily: headingFamily }}
                  className="mt-0.5 truncate text-base font-normal"
                >
                  {page.heading}
                </h3>
              </div>
              {page.subheading && (
                <p className="truncate text-right text-[10.5px] italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* MONOGRAPH SPREAD — 3-Column Joan Mitchell Style (Left Title · Center Bleed Plate · Right Essay) */}
      {page.type === 'plate-editorial' && page.layout === 'monograph-spread' && (
        <div className="grid min-h-0 flex-1 grid-cols-[0.78fr_1.18fr_1.04fr] gap-[4.5%]">
          <div className="flex min-h-0 flex-col justify-between py-[6%]">
            <div>
              <h3
                style={{ fontFamily: headingFamily }}
                className={`font-normal tracking-tight ${headlineSizeClass(page.heading, compact)}`}
              >
                {page.heading}
              </h3>
              {!compact && page.subheading && (
                <p className="mt-3 text-[10.5px] leading-snug italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
            </div>
            {!compact && (publication?.editorName || page.quoteAuthor) && (
              <p className="text-[9.5px] tracking-wide" style={{ color: muted }}>
                {publication?.editorName || page.quoteAuthor}
              </p>
            )}
          </div>

          <div className="-my-[4%] min-h-0 overflow-hidden">
            <SmartPlate
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.heading}
              cover
              className="size-full"
            />
          </div>

          <div className="flex min-h-0 flex-col overflow-hidden py-[2%]">
            {!compact && (
              <div className="min-h-0 flex-1 space-y-2.5 overflow-hidden text-[10px] leading-[1.56]">
                {paragraphs.map((para, i) => (
                  <p key={i} className={i > 0 ? 'indent-3' : ''}>
                    {para}
                  </p>
                ))}
              </div>
            )}
            {!compact && (page.artworkMeta?.artist || page.artworkMeta?.medium) && (
              <div
                className="mt-auto border-t pt-2 text-[8.5px] leading-snug"
                style={{ borderColor: `${accent}35`, color: muted }}
              >
                {page.artworkMeta?.artist && (
                  <p className="font-medium italic">{page.artworkMeta.artist}</p>
                )}
                <p className="truncate">
                  {page.artworkMeta?.medium}
                  {page.artworkMeta?.department ? ` · ${page.artworkMeta.department}` : ''}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDITORIAL PLATE — True Asymmetric Composition Adapting to Landscape vs Portrait */}
      {page.type === 'plate-editorial' && page.layout !== 'monograph-spread' && (
        isLandscape || page.layout === 'centered-plate' ? (
          /* LANDSCAPE / WIDE ARTWORK: Off-axis horizontal hero band (zero gray bars!) + Asymmetric 2-column magazine footer */
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-[5%]">
            {/* Offset asymmetric horizontal plate: right-aligned for asymmetric-right, left-aligned for asymmetric-left */}
            <div
              className={`flex min-h-0 flex-[1.15] items-center ${
                page.layout === 'asymmetric-right'
                  ? 'justify-end pl-[10%]'
                  : page.layout === 'avant-collage'
                    ? 'justify-start pr-[14%]'
                    : 'justify-start pr-[8%]'
              }`}
            >
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={page.heading}
                onOrientation={setImgRatio}
                className="max-h-full max-w-full shadow-[0_14px_32px_-16px_rgba(20,18,16,0.28)]"
              />
            </div>

            {/* Asymmetric editorial text grid underneath: Left 44% Display Title + Meta, Right 56% Art Essay */}
            <div
              className="grid min-h-0 flex-[0.85] grid-cols-[0.86fr_1.14fr] gap-[6%] border-t pt-[3.5%]"
              style={{ borderColor: `${accent}35` }}
            >
              <div className="flex min-h-0 flex-col justify-between overflow-hidden">
                <div>
                  <p
                    className={
                      compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.24em] uppercase'
                    }
                    style={{ color: accent }}
                  >
                    {page.kicker}
                  </p>
                  <h3
                    style={{ fontFamily: headingFamily }}
                    className={`mt-1.5 font-normal ${headlineSizeClass(page.heading, compact)}`}
                  >
                    {page.heading}
                  </h3>
                  {!compact && page.subheading && (
                    <p className="mt-1.5 text-[10.5px] leading-snug italic" style={{ color: muted }}>
                      {page.subheading}
                    </p>
                  )}
                </div>
                {!compact && page.artworkMeta?.medium && (
                  <p className="mt-2 truncate text-[8.5px]" style={{ color: muted }}>
                    {page.artworkMeta.medium}
                    {page.artworkMeta.department ? ` · ${page.artworkMeta.department}` : ''}
                  </p>
                )}
              </div>

              {!compact && (
                <div className={`min-h-0 space-y-2.5 overflow-hidden ${scaleClass}`}>
                  {paragraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* PORTRAIT / TALL ARTWORK: Asymmetric Split Columns with Staggered Vertical Offset */
          <div
            className={`grid min-h-0 flex-1 gap-[6%] ${
              page.layout === 'asymmetric-right'
                ? 'grid-cols-[0.82fr_1.18fr]'
                : 'grid-cols-[1.18fr_0.82fr]'
            }`}
          >
            <div
              className={`flex min-h-0 items-center justify-center ${
                page.layout === 'asymmetric-right' ? 'order-2 pt-[6%]' : 'order-1 pb-[6%]'
              }`}
            >
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={page.heading}
                onOrientation={setImgRatio}
                className="max-h-full max-w-full shadow-[0_14px_32px_-16px_rgba(20,18,16,0.28)]"
              />
            </div>

            <div
              className={`flex min-h-0 flex-col overflow-hidden ${
                page.layout === 'asymmetric-right' ? 'order-1 justify-end pb-[4%]' : 'order-2 pt-[8%]'
              }`}
            >
              <p
                className={
                  compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.24em] uppercase'
                }
                style={{ color: accent }}
              >
                {page.kicker}
              </p>
              <h3
                style={{ fontFamily: headingFamily }}
                className={`mt-1.5 font-normal ${headlineSizeClass(page.heading, compact)}`}
              >
                {page.heading}
              </h3>
              {!compact && page.subheading && (
                <p className="mt-1.5 text-[10.5px] leading-snug italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
              {!compact && (
                <div className={`mt-3.5 min-h-0 flex-1 space-y-2.5 overflow-hidden ${scaleClass}`}>
                  {paragraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}
              {!compact && page.artworkMeta?.medium && (
                <p
                  className="mt-auto border-t pt-2 text-[8.5px] tracking-wide"
                  style={{ borderColor: `${accent}35`, color: muted }}
                >
                  {page.artworkMeta.medium}
                  {page.artworkMeta.department ? ` · ${page.artworkMeta.department}` : ''}
                </p>
              )}
            </div>
          </div>
        )
      )}

      {/* DIPTYCH — Asymmetric Staggered Gallery Composition (NEVER 2 skinny gray boxes!) */}
      {page.type === 'diptych' && (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-[4%]">
          {/* Upper-left prominent plate + upper-right title & metadata */}
          <div className="grid min-h-0 flex-1 grid-cols-[1.25fr_0.75fr] items-start gap-[5%]">
            <div className="flex h-full min-h-0 items-start justify-start">
              <SmartPlate
                src={page.imageUrlLarge || page.imageUrl}
                alt={page.artworkMeta?.title || ''}
                className="max-h-full max-w-full shadow-[0_12px_28px_-14px_rgba(20,18,16,0.26)]"
              />
            </div>
            {!compact && (
              <div className="flex flex-col pt-1">
                <p className="text-[8.5px] tracking-[0.24em] uppercase" style={{ color: accent }}>
                  {page.kicker}
                </p>
                <h3
                  style={{ fontFamily: headingFamily }}
                  className={`mt-1.5 font-normal ${headlineSizeClass(page.heading, compact)}`}
                >
                  {page.heading}
                </h3>
                {page.subheading && (
                  <p className="mt-1.5 text-[10px] italic" style={{ color: muted }}>
                    {page.subheading}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Lower-left editorial note + lower-right offset second plate */}
          <div className="grid min-h-0 flex-1 grid-cols-[0.78fr_1.22fr] items-end gap-[5%]">
            {!compact ? (
              <div
                className="border-t pt-2.5 text-[10px] leading-[1.55]"
                style={{ borderColor: `${accent}35`, color: muted }}
              >
                <p className="line-clamp-5">{page.body}</p>
              </div>
            ) : (
              <div />
            )}
            <div className="flex h-full min-h-0 items-end justify-end">
              <SmartPlate
                src={page.secondaryImageUrlLarge || page.secondaryImageUrl}
                alt={page.secondaryArtworkMeta?.title || ''}
                className="max-h-full max-w-full shadow-[0_12px_28px_-14px_rgba(20,18,16,0.26)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* PULL QUOTE */}
      {page.type === 'quote' && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-[10%] text-center">
          <span
            aria-hidden="true"
            className="mb-5 block h-px w-12"
            style={{ backgroundColor: accent }}
          />
          <blockquote
            style={{ fontFamily: headingFamily }}
            className={
              compact
                ? 'line-clamp-3 text-[8px] italic'
                : 'text-[clamp(1.2rem,2.4vw,1.85rem)] leading-relaxed font-normal italic'
            }
          >
            “{page.quote || page.heading}”
          </blockquote>
          {!compact && page.quoteAuthor && (
            <p className="mt-5 text-[9.5px] tracking-[0.26em] uppercase" style={{ color: accent }}>
              — {page.quoteAuthor}
            </p>
          )}
        </div>
      )}

      {/* COLOPHON */}
      {page.type === 'colophon' && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-[10%] text-center">
          <p
            className={compact ? 'text-[5px] uppercase' : 'text-[8.5px] tracking-[0.28em] uppercase'}
            style={{ color: accent }}
          >
            {page.kicker || 'Colophon'}
          </p>
          <h3
            style={{ fontFamily: headingFamily }}
            className={compact ? 'mt-1 text-[8px]' : 'mt-2 text-2xl font-normal'}
          >
            {page.heading || publication?.title}
          </h3>
          {!compact && page.subheading && (
            <p className="mt-1 text-xs italic" style={{ color: muted }}>
              {page.subheading}
            </p>
          )}
          {!compact && (
            <div className="mt-6 max-w-sm space-y-3 text-xs leading-relaxed" style={{ color: muted }}>
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
          {!compact && publication?.printSpec && (
            <p
              className="mt-8 border-t pt-3 text-[8.5px] tracking-[0.2em] uppercase"
              style={{ borderColor: `${accent}45`, color: muted }}
            >
              {publication.printSpec.pageSize} · {publication.printSpec.colorProfile} ·{' '}
              {publication.printSpec.bleedMm}mm Bleed
            </p>
          )}
        </div>
      )}

      {/* Folio Number */}
      {page.type !== 'cover' && !compact && (
        <div
          className="mt-[3%] flex shrink-0 items-center justify-between text-[8.5px] tracking-[0.22em]"
          style={{ color: muted }}
        >
          <span>{publication?.issueNumber || ''}</span>
          <span>{String(pageNumber).padStart(2, '0')}</span>
        </div>
      )}
    </div>
  );
}
