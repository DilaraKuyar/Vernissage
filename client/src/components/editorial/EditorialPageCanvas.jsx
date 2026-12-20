// High-craft editorial page renderer used across the Studio stage, thumbnail rail, and 3D Flipbook.
// Supports Vogue / Kinfolk / Museum Catalogue / Avant-Garde compositions, asymmetric grids,
// full-bleed plates, diptych spreads, drop caps, per-page overrides, and optional print bleed guides.
import { apiAssetUrl } from '../../api/collection.js';
import {
  BODY_FONTS,
  HEADING_FONTS,
  pageAspectRatio,
} from '../../utils/editorialTemplates.js';

function PlateImage({ src, alt = '', className = '' }) {
  if (!src) {
    return (
      <div
        className={`flex items-center justify-center border border-current/15 bg-current/5 text-[10px] tracking-[0.2em] uppercase opacity-50 ${className}`}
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
      className={`object-cover ${className}`}
    />
  );
}

export default function EditorialPageCanvas({
  page,
  pageNumber = 1,
  publication,
  showPrintGuides = false,
  compact = false,
  className = '',
}) {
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
      ? 'text-[13px] leading-[1.68]'
      : typography.scale === 'compact'
        ? 'text-[11px] leading-[1.52]'
        : 'text-[12px] leading-[1.6]';

  const alignClass =
    overrides.textAlign === 'center'
      ? 'text-center'
      : overrides.textAlign === 'right'
        ? 'text-right'
        : 'text-left';

  const ratio = pageAspectRatio(publication?.printSpec?.pageSize);
  const pad = compact ? 'p-2.5' : 'p-[7.5%]';
  const paragraphs = (page?.body || '').split(/\n{2,}/).filter(Boolean);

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

      {/* Running Header on Interior Pages */}
      {page.type !== 'cover' && !compact && (
        <div
          className="mb-[4%] flex shrink-0 items-center justify-between border-b pb-1.5 text-[9px] tracking-[0.22em] uppercase"
          style={{ borderColor: `${accent}55`, color: muted }}
        >
          <span className="truncate">{publication?.title || 'Vernissage'}</span>
          <span>{page.kicker || publication?.issueNumber}</span>
        </div>
      )}

      {/* COVER */}
      {page.type === 'cover' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-baseline justify-between gap-2 pb-[3%]">
            <span
              className={compact ? 'text-[6px] tracking-[0.28em] uppercase' : 'text-[11px] font-medium tracking-[0.34em] uppercase'}
              style={{ color: accent }}
            >
              Vernissage
            </span>
            {!compact && page.kicker && (
              <span className="text-[9px] tracking-[0.22em] uppercase" style={{ color: muted }}>
                {page.kicker}
              </span>
            )}
          </div>

          <div
            className={`relative min-h-0 flex-1 overflow-hidden ${
              page.layout === 'avant-collage' ? 'ml-[10%] mr-[2%] my-[2%]' : ''
            }`}
          >
            <PlateImage
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.heading}
              className="size-full"
            />
          </div>

          <div className="pt-[4%]">
            <h2
              style={{ fontFamily: headingFamily }}
              className={
                compact
                  ? 'line-clamp-2 text-[10px] leading-tight font-normal'
                  : 'line-clamp-2 text-[clamp(1.35rem,3vw,2.45rem)] leading-[1.06] font-normal tracking-tight'
              }
            >
              {page.heading || publication?.title}
            </h2>
            {!compact && page.subheading && (
              <p className="mt-2 line-clamp-2 text-xs italic" style={{ color: muted }}>
                {page.subheading}
              </p>
            )}
            {!compact && (publication?.editorName || page.quoteAuthor) && (
              <p
                className="mt-3 text-[9px] tracking-[0.22em] uppercase"
                style={{ color: accent }}
              >
                Edited by {publication?.editorName || page.quoteAuthor}
              </p>
            )}
          </div>
        </div>
      )}

      {/* TABLE OF CONTENTS */}
      {page.type === 'toc' && (
        <div className="grid min-h-0 flex-1 grid-cols-[1.2fr_0.8fr] gap-[6%]">
          <div className="flex min-h-0 flex-col">
            <p
              className={compact ? 'text-[5px] uppercase' : 'text-[9px] tracking-[0.25em] uppercase'}
              style={{ color: accent }}
            >
              {page.kicker || 'Contents'}
            </p>
            <h2
              style={{ fontFamily: headingFamily }}
              className={
                compact
                  ? 'mt-1 text-[9px] leading-tight'
                  : 'mt-2 text-[clamp(1.25rem,2.4vw,1.9rem)] leading-tight font-normal'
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
              <ul className="mt-5 space-y-2 overflow-hidden border-t pt-4 text-[11px]" style={{ borderColor: `${accent}40` }}>
                {(page.body || '')
                  .split('\n')
                  .filter(Boolean)
                  .slice(0, 14)
                  .map((line, i) => (
                    <li key={i} className="truncate border-b border-current/10 pb-1.5">
                      {line}
                    </li>
                  ))}
              </ul>
            )}
          </div>
          <div className="min-h-0 overflow-hidden pt-[14%]">
            <PlateImage src={page.imageUrl} alt="" className="h-[78%] w-full" />
          </div>
        </div>
      )}

      {/* FOREWORD / VOICES */}
      {(page.type === 'foreword' || page.type === 'voices') && (
        <div className="flex min-h-0 flex-1 flex-col">
          <p
            className={compact ? 'text-[5px] uppercase' : 'text-[9px] tracking-[0.26em] uppercase'}
            style={{ color: accent }}
          >
            {page.kicker}
          </p>
          <h2
            style={{ fontFamily: headingFamily }}
            className={
              compact
                ? 'mt-1 text-[9px] leading-tight'
                : 'mt-2 text-[clamp(1.3rem,2.5vw,2rem)] leading-tight font-normal'
            }
          >
            {page.heading}
          </h2>
          {!compact && page.subheading && (
            <p className="mt-1 text-xs italic" style={{ color: muted }}>
              {page.subheading}
            </p>
          )}
          {!compact && (
            <div
              className={`mt-5 min-h-0 flex-1 overflow-hidden ${scaleClass} ${
                page.layout === 'editorial-columns' ? 'columns-2 gap-6' : 'max-w-[90%]'
              }`}
            >
              {paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={`mb-3 break-inside-avoid ${
                    idx === 0 && page.type === 'foreword'
                      ? 'first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-4xl first-letter:leading-[0.85]'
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
              className="mt-auto border-l-2 pl-3.5 text-xs italic"
              style={{ borderColor: accent, color: muted }}
            >
              “{page.quote}”
            </blockquote>
          )}
        </div>
      )}

      {/* FULL-BLEED PLATE */}
      {page.type === 'plate-full' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-hidden">
            <PlateImage
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.heading}
              className="size-full"
            />
          </div>
          {!compact && (
            <div className="mt-[3.5%] flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <p
                  className="text-[9px] tracking-[0.22em] uppercase"
                  style={{ color: accent }}
                >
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
                <p className="shrink-0 text-[11px] italic" style={{ color: muted }}>
                  {page.subheading}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* EDITORIAL PLATE (Asymmetric Left / Right / Centered / Avant-Garde) */}
      {page.type === 'plate-editorial' && (
        <div
          className={`grid min-h-0 flex-1 gap-[5%] ${
            page.layout === 'centered-plate'
              ? 'grid-rows-[1.25fr_0.75fr]'
              : page.layout === 'asymmetric-right'
                ? 'grid-cols-[0.85fr_1.15fr]'
                : 'grid-cols-[1.15fr_0.85fr]'
          }`}
        >
          <div
            className={`min-h-0 overflow-hidden ${
              page.layout === 'asymmetric-right' ? 'order-2' : 'order-1'
            } ${page.layout === 'avant-collage' ? 'pt-[10%]' : ''}`}
          >
            <PlateImage
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.heading}
              className="size-full"
            />
          </div>

          <div
            className={`flex min-h-0 flex-col overflow-hidden ${
              page.layout === 'asymmetric-right' ? 'order-1' : 'order-2'
            }`}
          >
            <p
              className={compact ? 'text-[5px] uppercase' : 'text-[9px] tracking-[0.24em] uppercase'}
              style={{ color: accent }}
            >
              {page.kicker}
            </p>
            <h3
              style={{ fontFamily: headingFamily }}
              className={
                compact
                  ? 'mt-1 line-clamp-2 text-[8px] leading-tight'
                  : 'mt-1.5 text-[clamp(1.05rem,2vw,1.5rem)] leading-snug font-normal'
              }
            >
              {page.heading}
            </h3>
            {!compact && page.subheading && (
              <p className="mt-1 text-[11px] italic" style={{ color: muted }}>
                {page.subheading}
              </p>
            )}
            {!compact && (
              <div className={`mt-3 min-h-0 flex-1 space-y-2.5 overflow-hidden ${scaleClass}`}>
                {paragraphs.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            )}
            {!compact && page.artworkMeta?.medium && (
              <p
                className="mt-auto border-t pt-2 text-[9px] tracking-wide"
                style={{ borderColor: `${accent}35`, color: muted }}
              >
                {page.artworkMeta.medium}
                {page.artworkMeta.department ? ` · ${page.artworkMeta.department}` : ''}
              </p>
            )}
          </div>
        </div>
      )}

      {/* DIPTYCH (Two-Artwork Paired Spread) */}
      {page.type === 'diptych' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {!compact && (
            <div className="mb-[3%]">
              <p className="text-[9px] tracking-[0.24em] uppercase" style={{ color: accent }}>
                {page.kicker}
              </p>
              <h3
                style={{ fontFamily: headingFamily }}
                className="mt-1 truncate text-[clamp(1rem,1.8vw,1.4rem)] font-normal"
              >
                {page.heading}
              </h3>
            </div>
          )}
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-[4%]">
            <PlateImage
              src={page.imageUrlLarge || page.imageUrl}
              alt={page.artworkMeta?.title || ''}
              className="size-full"
            />
            <PlateImage
              src={page.secondaryImageUrlLarge || page.secondaryImageUrl}
              alt={page.secondaryArtworkMeta?.title || ''}
              className="size-full"
            />
          </div>
          {!compact && page.body && (
            <p className="mt-[3%] line-clamp-3 text-[11px] leading-relaxed" style={{ color: muted }}>
              {page.body}
            </p>
          )}
        </div>
      )}

      {/* PULL QUOTE */}
      {page.type === 'quote' && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-[8%] text-center">
          <span
            aria-hidden="true"
            className="mb-4 block h-px w-12"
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
            <p
              className="mt-5 text-[10px] tracking-[0.25em] uppercase"
              style={{ color: accent }}
            >
              — {page.quoteAuthor}
            </p>
          )}
        </div>
      )}

      {/* COLOPHON */}
      {page.type === 'colophon' && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-[10%] text-center">
          <p
            className={compact ? 'text-[5px] uppercase' : 'text-[9px] tracking-[0.28em] uppercase'}
            style={{ color: accent }}
          >
            {page.kicker || 'Colophon'}
          </p>
          <h3
            style={{ fontFamily: headingFamily }}
            className={
              compact ? 'mt-1 text-[8px]' : 'mt-2 text-2xl font-normal'
            }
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
              className="mt-8 border-t pt-3 text-[9px] tracking-[0.2em] uppercase"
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
          className="mt-[3%] flex shrink-0 items-center justify-between text-[9px] tracking-[0.2em]"
          style={{ color: muted }}
        >
          <span>{publication?.issueNumber || ''}</span>
          <span>{String(pageNumber).padStart(2, '0')}</span>
        </div>
      )}
    </div>
  );
}
