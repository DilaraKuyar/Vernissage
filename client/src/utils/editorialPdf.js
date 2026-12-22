// Real PDF Export Engine powered by pdf-lib.
// Produces two genuinely distinct, downloadable PDFs:
// 1. Digital Reading PDF: sRGB, zero bleed, clean reading margins, optimized image compression.
// 2. Print-Ready Press PDF: exact physical trim size, 3mm/5mm bleed, real PDF TrimBox & BleedBox,
//    corner crop marks, press slug metadata, safe print margins, high-res images, and CMYK color operators.
import { PDFDocument, StandardFonts, cmyk, rgb } from 'pdf-lib';
import { apiAssetUrl } from '../api/collection.js';
import { joinSentenceUnits, tokenizeBodySentences } from './editorialPagination.js';
import {
  PRINT_PAGE_DIMENSIONS_MM,
  sharedDiptychHeading,
  splitEditorialTitle,
} from './editorialTemplates.js';

const MM_TO_PT = 72 / 25.4;

export function mmToPt(mm) {
  return mm * MM_TO_PT;
}

export function hexToRgbChannels(hex, fallback = '#141210') {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex || '') ? hex : fallback;
  return {
    r: Number.parseInt(clean.slice(1, 3), 16) / 255,
    g: Number.parseInt(clean.slice(3, 5), 16) / 255,
    b: Number.parseInt(clean.slice(5, 7), 16) / 255,
  };
}

export function hexToCmykChannels(hex, fallback = '#141210') {
  const { r, g, b } = hexToRgbChannels(hex, fallback);
  const k = 1 - Math.max(r, g, b);
  if (k >= 0.999) return { c: 0, m: 0, y: 0, k: 1 };
  const denom = 1 - k;
  return {
    c: (1 - r - k) / denom,
    m: (1 - g - k) / denom,
    y: (1 - b - k) / denom,
    k,
  };
}

function makePdfColor(hex, useCmyk, fallback = '#141210') {
  if (useCmyk) {
    const { c, m, y, k } = hexToCmykChannels(hex, fallback);
    return cmyk(c, m, y, k);
  }
  const { r, g, b } = hexToRgbChannels(hex, fallback);
  return rgb(r, g, b);
}

// Standard PDF Type-1 fonts use WinAnsi encoding. Normalize non-WinAnsi glyphs (such as Turkish
// ş/ğ/ı/İ) cleanly so pdf-lib never throws an encoding error while preserving all WinAnsi chars.
export function toWinAnsiSafe(text = '') {
  return String(text)
    .replace(/\r\n/g, '\n')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/…/g, '...')
    .replace(/·/g, ' - ')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, '');
}

function wrapText(text, font, fontSize, maxWidth) {
  const safe = toWinAnsiSafe(text);
  const paragraphs = safe.split('\n');
  const lines = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

// Splits prose by exact PDF line metrics strictly at COMPLETE SENTENCE boundaries so no PDF page
// ever cuts off mid-sentence or silently drops text.
function splitBodyForPdfBox(text, font, fontSize, maxWidth, availableHeight, lineHeight, paraGap) {
  const units = tokenizeBodySentences(text);
  if (units.length === 0) return { lines: [], remainder: '' };

  function measureHeight(lines) {
    let h = 0;
    for (const line of lines) {
      h += line === '' ? paraGap : lineHeight;
    }
    return h;
  }

  let bestCount = 0;
  let bestLines = [];
  for (let count = 1; count <= units.length; count += 1) {
    const candidateText = joinSentenceUnits(units.slice(0, count));
    const lines = wrapText(candidateText, font, fontSize, maxWidth);
    if (measureHeight(lines) <= availableHeight || count === 1) {
      bestCount = count;
      bestLines = lines;
    } else {
      break;
    }
  }

  return {
    lines: bestLines,
    remainder: bestCount < units.length ? joinSentenceUnits(units.slice(bestCount)) : '',
  };
}
// Loads a CORS-safe artwork image and re-encodes to JPEG bytes (optionally print-gamut toned for CMYK)
async function loadImageJpegBytes(rawUrl, { highRes = true, printGamut = false } = {}) {
  if (!rawUrl || typeof window === 'undefined') return null;
  const resolved = apiAssetUrl(rawUrl);
  try {
    const res = await fetch(resolved, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = objectUrl;
      await img.decode();

      const maxDim = highRes ? 2000 : 1200;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      if (printGamut) {
        // Subtle ink-limit / uncoated-stock gamut softening for print preview fidelity
        ctx.filter = 'saturate(0.92) contrast(0.98)';
      }
      ctx.drawImage(img, 0, 0, w, h);

      const jpegBlob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', highRes ? 0.94 : 0.85)
      );
      if (!jpegBlob) return null;
      return new Uint8Array(await jpegBlob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

function drawCropMarks(page, { trimX, trimY, trimW, trimH, bleedPt, useCmyk, font, slugText }) {
  if (bleedPt <= 0) return;
  const markColor = useCmyk ? cmyk(0, 0, 0, 1) : rgb(0, 0, 0);
  const gap = Math.min(4, bleedPt * 0.35);
  const len = Math.max(6, bleedPt - gap);

  const corners = [
    [trimX, trimY, -1, -1],
    [trimX + trimW, trimY, 1, -1],
    [trimX, trimY + trimH, -1, 1],
    [trimX + trimW, trimY + trimH, 1, 1],
  ];

  for (const [cx, cy, dx, dy] of corners) {
    page.drawLine({
      start: { x: cx + dx * gap, y: cy },
      end: { x: cx + dx * (gap + len), y: cy },
      thickness: 0.4,
      color: markColor,
    });
    page.drawLine({
      start: { x: cx, y: cy + dy * gap },
      end: { x: cx, y: cy + dy * (gap + len) },
      thickness: 0.4,
      color: markColor,
    });
  }

  if (slugText && bleedPt >= 7) {
    page.drawText(toWinAnsiSafe(slugText), {
      x: trimX + 6,
      y: Math.max(2, trimY - 7),
      size: 5.5,
      font,
      color: markColor,
      opacity: 0.75,
    });
  }
}

function drawFittedImage(page, pdfImage, box) {
  const imgRatio = pdfImage.width / pdfImage.height;
  const boxRatio = box.w / box.h;
  let drawW = box.w;
  let drawH = box.h;
  let drawX = box.x;
  let drawY = box.y;

  if (imgRatio > boxRatio) {
    drawH = box.w / imgRatio;
    drawY = box.y + (box.h - drawH) / 2;
  } else {
    drawW = box.h * imgRatio;
    drawX = box.x + (box.w - drawW) / 2;
  }

  page.drawImage(pdfImage, { x: drawX, y: drawY, width: drawW, height: drawH });
}

export async function exportPublicationPdf(publication, { mode = 'digital', onProgress } = {}) {
  const isPrint = mode === 'print';
  const spec = publication.printSpec || {};
  const dim = PRINT_PAGE_DIMENSIONS_MM[spec.pageSize] || PRINT_PAGE_DIMENSIONS_MM.ArtBook;

  const trimW = mmToPt(dim.widthMm);
  const trimH = mmToPt(dim.heightMm);
  const bleedMm = isPrint ? (spec.bleedMm ?? 3) : 0;
  const bleedPt = mmToPt(bleedMm);
  const marginPt = mmToPt(spec.marginMm ?? 18);
  const mediaW = trimW + bleedPt * 2;
  const mediaH = trimH + bleedPt * 2;
  const useCmyk = isPrint && spec.colorProfile !== 'sRGB-Digital';
  const highRes = isPrint ? spec.highResImages !== false : false;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(toWinAnsiSafe(publication.title || 'Vernissage Publication'));
  pdfDoc.setAuthor(toWinAnsiSafe(publication.editorName || 'Vernissage Curator'));
  pdfDoc.setSubject(
    toWinAnsiSafe(
      `${publication.subtitle || 'Editorial Exhibition Catalogue'} (${isPrint ? `Print-Ready ${spec.colorProfile || 'CMYK-FOGRA39'}` : 'Digital Edition'})`
    )
  );
  pdfDoc.setCreator('Vernissage Editorial Publishing Studio');
  pdfDoc.setProducer('Vernissage / pdf-lib');

  const serifRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const sansRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = publication.pages || [];
  const palette = publication.palette || {
    paper: '#fbf9f5',
    ink: '#141210',
    accent: '#a6844e',
    muted: '#6b6258',
  };

  // Cache embedded images by URL so repeated cover/TOC plates are only fetched once
  const imageCache = new Map();
  async function getEmbeddedImage(pageObj, secondary = false) {
    const raw = secondary
      ? (highRes ? pageObj.secondaryImageUrlLarge : null) || pageObj.secondaryImageUrl
      : (highRes ? pageObj.imageUrlLarge : null) || pageObj.imageUrl;
    if (!raw) return null;
    if (imageCache.has(raw)) return imageCache.get(raw);
    const bytes = await loadImageJpegBytes(raw, { highRes, printGamut: useCmyk });
    if (!bytes) {
      imageCache.set(raw, null);
      return null;
    }
    const embedded = await pdfDoc.embedJpg(bytes);
    imageCache.set(raw, embedded);
    return embedded;
  }

  let emittedPageCount = 0;

  function createStyledPdfPage(p, folioNumber) {
    const pdfPage = pdfDoc.addPage([mediaW, mediaH]);
    if (isPrint && bleedPt > 0) {
      pdfPage.setBleedBox(0, 0, mediaW, mediaH);
      pdfPage.setTrimBox(bleedPt, bleedPt, trimW, trimH);
    }

    const bgHex = p.styleOverrides?.background || palette.paper;
    const textHex = p.styleOverrides?.textColor || palette.ink;
    const accentHex = p.styleOverrides?.accentColor || palette.accent;
    const mutedHex = palette.muted || '#665c52';

    const bgColor = makePdfColor(bgHex, useCmyk, '#fbf9f5');
    const textColor = makePdfColor(textHex, useCmyk, '#141210');
    const accentColor = makePdfColor(accentHex, useCmyk, '#a6844e');
    const mutedColor = makePdfColor(mutedHex, useCmyk, '#665c52');

    // Full-bleed paper background (extends cleanly into bleed zone!)
    pdfPage.drawRectangle({ x: 0, y: 0, width: mediaW, height: mediaH, color: bgColor });

    const safeX = bleedPt + marginPt;
    const safeY = bleedPt + marginPt;
    const safeW = trimW - marginPt * 2;
    const safeH = trimH - marginPt * 2;

    // Running folio header / footer (skipped on Cover)
    if (p.type !== 'cover') {
      pdfPage.drawText(
        toWinAnsiSafe((publication.title || '').toUpperCase()).slice(0, 60),
        {
          x: safeX,
          y: safeY + safeH - 6,
          size: 7.5,
          font: sansRegular,
          color: mutedColor,
        }
      );
      const folio = String(folioNumber).padStart(2, '0');
      const folioW = sansRegular.widthOfTextAtSize(folio, 8);
      pdfPage.drawText(folio, {
        x: safeX + safeW - folioW,
        y: safeY - 6,
        size: 8,
        font: sansRegular,
        color: mutedColor,
      });
      pdfPage.drawLine({
        start: { x: safeX, y: safeY + safeH - 12 },
        end: { x: safeX + safeW, y: safeY + safeH - 12 },
        thickness: 0.4,
        color: accentColor,
        opacity: 0.55,
      });
    }

    return { pdfPage, textColor, accentColor, mutedColor, safeX, safeY, safeW, safeH };
  }

  function finalizePrintMarks(pdfPage, folioNumber) {
    if (isPrint && spec.cropMarks !== false && bleedPt > 0) {
      drawCropMarks(pdfPage, {
        trimX: bleedPt,
        trimY: bleedPt,
        trimW,
        trimH,
        bleedPt,
        useCmyk,
        font: sansRegular,
        slugText: `${publication.issueNumber || 'Edition'} · P.${folioNumber} · ${spec.colorProfile || 'CMYK-FOGRA39'} · ${dim.widthMm}x${dim.heightMm}mm + ${bleedMm}mm bleed`,
      });
    }
  }

  function drawContinuationPages(sourcePage, remainderText) {
    let rest = remainderText;
    let guard = 0;
    while (rest && guard < 10) {
      guard += 1;
      emittedPageCount += 1;
      const folioNumber = emittedPageCount;
      const ctx = createStyledPdfPage(sourcePage, folioNumber);
      let cy = ctx.safeY + ctx.safeH - 36;

      ctx.pdfPage.drawText(
        toWinAnsiSafe(`${sourcePage.kicker || sourcePage.heading || 'Essay'} - CONTINUED`).toUpperCase(),
        { x: ctx.safeX, y: cy, size: 8, font: sansRegular, color: ctx.accentColor }
      );
      cy -= 22;

      const avail = Math.max(40, cy - (ctx.safeY + 18));
      const chunk = splitBodyForPdfBox(rest, serifRegular, 10.5, ctx.safeW, avail, 15, 8);
      for (const line of chunk.lines) {
        if (line === '') {
          cy -= 8;
          continue;
        }
        ctx.pdfPage.drawText(line, {
          x: ctx.safeX,
          y: cy,
          size: 10.5,
          font: serifRegular,
          color: ctx.textColor,
        });
        cy -= 15;
      }

      finalizePrintMarks(ctx.pdfPage, folioNumber);
      rest = chunk.remainder;
    }
  }

  for (let idx = 0; idx < pages.length; idx += 1) {
    const p = pages[idx];
    onProgress?.({ current: idx + 1, total: pages.length, label: p.heading || p.type });

    emittedPageCount += 1;
    const folioNumber = emittedPageCount;
    const { pdfPage, textColor, accentColor, mutedColor, safeX, safeY, safeW, safeH } =
      createStyledPdfPage(p, folioNumber);

    const primaryImg = await getEmbeddedImage(p, false);
    const secondaryImg = p.type === 'diptych' ? await getEmbeddedImage(p, true) : null;
    let bodyRemainder = '';

    if (p.type === 'cover') {
      // Masthead
      const masthead = 'VERNISSAGE';
      const mhSize = 11;
      pdfPage.drawText(masthead, {
        x: safeX,
        y: safeY + safeH - 14,
        size: mhSize,
        font: sansRegular,
        color: accentColor,
      });
      if (p.kicker) {
        const kText = toWinAnsiSafe(p.kicker.toUpperCase());
        const kw = sansRegular.widthOfTextAtSize(kText, 8);
        pdfPage.drawText(kText, {
          x: safeX + safeW - kw,
          y: safeY + safeH - 13,
          size: 8,
          font: sansRegular,
          color: mutedColor,
        });
      }

      // Cover artwork plate
      if (primaryImg) {
        drawFittedImage(pdfPage, primaryImg, {
          x: safeX,
          y: safeY + safeH * 0.24,
          w: safeW,
          h: safeH * 0.64,
        });
      }

      // Large editorial cover title
      const titleLines = wrapText(p.heading || publication.title, serifBold, 28, safeW);
      let ty = safeY + safeH * 0.18;
      for (const line of titleLines.slice(0, 3)) {
        pdfPage.drawText(line, { x: safeX, y: ty, size: 28, font: serifBold, color: textColor });
        ty -= 32;
      }
      if (p.subheading) {
        pdfPage.drawText(toWinAnsiSafe(p.subheading).slice(0, 90), {
          x: safeX,
          y: Math.max(safeY, ty - 4),
          size: 11,
          font: serifItalic,
          color: mutedColor,
        });
      }
    } else if (p.type === 'diptych') {
      // Kicker + short section heading (shared period or department, never "Title1 / Title2")
      let y = safeY + safeH - 34;
      if (p.kicker) {
        pdfPage.drawText(toWinAnsiSafe(p.kicker.toUpperCase()), {
          x: safeX,
          y,
          size: 8,
          font: sansRegular,
          color: accentColor,
        });
        y -= 18;
      }
      const sectionHeading =
        p.heading && !p.heading.includes(' / ')
          ? p.heading
          : sharedDiptychHeading(p.artworkMeta, p.secondaryArtworkMeta);
      const hLines = wrapText(sectionHeading, serifBold, 18, safeW);
      for (const l of hLines.slice(0, 2)) {
        pdfPage.drawText(l, { x: safeX, y, size: 18, font: serifBold, color: textColor });
        y -= 22;
      }

      const gap = 16;
      const colW = (safeW - gap) / 2;
      const imgH = safeH * (p.body?.trim() ? 0.44 : 0.56);
      const imgY = y - imgH - 6;

      if (primaryImg) {
        drawFittedImage(pdfPage, primaryImg, { x: safeX, y: imgY, w: colW, h: imgH });
      }
      if (secondaryImg) {
        drawFittedImage(pdfPage, secondaryImg, {
          x: safeX + colW + gap,
          y: imgY,
          w: colW,
          h: imgH,
        });
      }

      // Draw each artwork's own cleaned short title & credits directly under its own image
      function drawPlateCaption(meta, colX, startY) {
        if (!meta) return startY;
        let cy = startY;
        const title = splitEditorialTitle(meta.title).displayTitle;
        const tLines = wrapText(title, serifBold, 10.5, colW);
        for (const tl of tLines.slice(0, 2)) {
          pdfPage.drawText(tl, { x: colX, y: cy, size: 10.5, font: serifBold, color: textColor });
          cy -= 13;
        }
        const credit = [meta.artist, meta.date].filter(Boolean).join(' · ');
        if (credit) {
          const cLines = wrapText(credit, serifItalic, 8.5, colW);
          for (const cl of cLines.slice(0, 2)) {
            pdfPage.drawText(cl, { x: colX, y: cy, size: 8.5, font: serifItalic, color: mutedColor });
            cy -= 11;
          }
        }
        if (meta.medium) {
          const mLines = wrapText(meta.medium, sansRegular, 7.5, colW);
          for (const ml of mLines.slice(0, 2)) {
            pdfPage.drawText(ml, { x: colX, y: cy, size: 7.5, font: sansRegular, color: mutedColor });
            cy -= 10;
          }
        }
        return cy;
      }

      const leftEndY = drawPlateCaption(p.artworkMeta, safeX, imgY - 16);
      const rightEndY = drawPlateCaption(p.secondaryArtworkMeta, safeX + colW + gap, imgY - 16);
      let by = Math.min(leftEndY, rightEndY) - 10;

      if (p.body?.trim()) {
        const availH = Math.max(28, by - (safeY + 14));
        const chunk = splitBodyForPdfBox(p.body, serifRegular, 10, safeW, availH, 14, 7);
        for (const line of chunk.lines) {
          if (line === '') {
            by -= 7;
            continue;
          }
          pdfPage.drawText(line, { x: safeX, y: by, size: 10, font: serifRegular, color: textColor });
          by -= 14;
        }
        bodyRemainder = chunk.remainder;
      }
    } else if (p.type === 'plate-full') {
      if (primaryImg) {
        drawFittedImage(pdfPage, primaryImg, {
          x: safeX,
          y: safeY + 62,
          w: safeW,
          h: safeH - 96,
        });
      }
      pdfPage.drawText(toWinAnsiSafe(p.kicker.toUpperCase()), {
        x: safeX,
        y: safeY + 42,
        size: 8,
        font: sansRegular,
        color: accentColor,
      });
      pdfPage.drawText(toWinAnsiSafe(p.heading).slice(0, 80), {
        x: safeX,
        y: safeY + 26,
        size: 14,
        font: serifBold,
        color: textColor,
      });
      if (p.subheading) {
        pdfPage.drawText(toWinAnsiSafe(p.subheading).slice(0, 95), {
          x: safeX,
          y: safeY + 12,
          size: 9.5,
          font: serifItalic,
          color: mutedColor,
        });
      }
    } else if (p.type === 'quote') {
      const qLines = wrapText(`“${p.quote || p.heading}”`, serifItalic, 20, safeW * 0.82);
      let qy = safeY + safeH * 0.58 + (qLines.length * 14) / 2;
      for (const l of qLines.slice(0, 8)) {
        const w = serifItalic.widthOfTextAtSize(l, 20);
        pdfPage.drawText(l, {
          x: safeX + (safeW - w) / 2,
          y: qy,
          size: 20,
          font: serifItalic,
          color: textColor,
        });
        qy -= 28;
      }
      if (p.quoteAuthor) {
        const aText = toWinAnsiSafe(`— ${p.quoteAuthor}`);
        const aw = sansRegular.widthOfTextAtSize(aText, 9.5);
        pdfPage.drawText(aText, {
          x: safeX + (safeW - aw) / 2,
          y: qy - 10,
          size: 9.5,
          font: sansRegular,
          color: accentColor,
        });
      }
    } else {
      // Standard editorial spread: TOC, Foreword, Plate Editorial, Voices, Colophon
      let y = safeY + safeH - 36;
      if (p.kicker) {
        pdfPage.drawText(toWinAnsiSafe(p.kicker.toUpperCase()), {
          x: safeX,
          y,
          size: 8,
          font: sansRegular,
          color: accentColor,
        });
        y -= 20;
      }
      if (p.heading) {
        const hLines = wrapText(p.heading, serifBold, 22, safeW);
        for (const l of hLines.slice(0, 3)) {
          pdfPage.drawText(l, { x: safeX, y, size: 22, font: serifBold, color: textColor });
          y -= 26;
        }
      }
      if (p.subheading) {
        pdfPage.drawText(toWinAnsiSafe(p.subheading).slice(0, 95), {
          x: safeX,
          y: y - 2,
          size: 10.5,
          font: serifItalic,
          color: mutedColor,
        });
        y -= 22;
      }

      if (primaryImg && p.type !== 'foreword' && p.type !== 'colophon' && p.type !== 'voices') {
        const imgH = safeH * 0.44;
        drawFittedImage(pdfPage, primaryImg, {
          x: safeX,
          y: y - imgH,
          w: safeW,
          h: imgH,
        });
        y -= imgH + 20;
      }

      const availBodyH = Math.max(30, y - (safeY + 20));
      const chunk = splitBodyForPdfBox(p.body, serifRegular, 10.5, safeW, availBodyH, 15, 8);
      for (const line of chunk.lines) {
        if (line === '') {
          y -= 8;
          continue;
        }
        pdfPage.drawText(line, { x: safeX, y, size: 10.5, font: serifRegular, color: textColor });
        y -= 15;
      }
      bodyRemainder = chunk.remainder;

      if (!bodyRemainder && p.quote && y > safeY + 42 && p.type !== 'voices') {
        y -= 10;
        pdfPage.drawLine({
          start: { x: safeX, y: y + 6 },
          end: { x: safeX + 36, y: y + 6 },
          thickness: 1,
          color: accentColor,
        });
        const qLines = wrapText(`“${p.quote}”`, serifItalic, 11, safeW - 12);
        if (y - qLines.length * 15 >= safeY + 10) {
          for (const ql of qLines) {
            pdfPage.drawText(ql, { x: safeX + 10, y: y - 8, size: 11, font: serifItalic, color: mutedColor });
            y -= 15;
          }
        }
      }
    }

    finalizePrintMarks(pdfPage, folioNumber);
    if (bodyRemainder) {
      drawContinuationPages(p, bodyRemainder);
    }
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const slug = (publication.title || 'vernissage-edition')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'vernissage-edition';
  const filename = `${slug}-${isPrint ? 'print-ready' : 'digital'}.pdf`;

  return { blob, filename, byteLength: pdfBytes.byteLength, pageCount: emittedPageCount };
}

export function downloadPdfBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
