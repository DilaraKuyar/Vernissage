// PhotoStudio: a modal that turns the user's photo into an oil painting in the style of a Met painting.
// Everything happens in the browser, in a Web Worker (color transfer + Kuwahara filter + canvas grain).
// The finished JPEG is sent to the server, together with the photo scaled to 1024 px (the "original", which
// only its owner can load again) and the slider values, so the painting can be edited later.
// A photo can be chosen with the file picker or dropped onto the photo area; both go through the same type
// and size checks.
//
// How to use it (D's editor or ArtworkPage):
//   <PhotoStudio open={open} onClose={() => setOpen(false)} onSave={(artwork) => ...} />
// Props:
//   open          - is the modal open
//   onClose()     - called when the user closes it
//   onSave(art)   - called after saving, with the server answer { id, title, imageUrl, ... }
//                   D puts it on the wall as { source: 'user', userArtworkId: art.id }
//   initialStyle  - optional starting style { metObjectId, title, artist }
//   saveLabel     - text of the save button (default "Hang on the wall")
//   editArtwork   - optional: a saved artwork with an original ({ userArtworkId, title, styleMetObjectId,
//                   settings }). The studio opens with its photo, style, sliders and title, and saving
//                   updates it (PATCH, same id) instead of making a new one.
import { useCallback, useEffect, useRef, useState } from 'react';
import { getArtwork, getErrorMessage, metImageUrl } from '../../api/collection.js';
import { isCanceled } from '../../api/http.js';
import {
  getUserArtworkOriginal,
  updateUserArtwork,
  uploadUserArtwork,
} from '../../api/userArtworks.js';
import { DEFAULT_PAINT_OPTIONS, STYLE_SUGGESTIONS } from '../../config/styleSuggestions.js';
import { useCollectionSearch } from '../../hooks/useCollectionSearch.js';
import ArtworkGrid from '../collection/ArtworkGrid.jsx';
import SearchBar from '../collection/SearchBar.jsx';
import Button from '../ui/Button.jsx';

const PREVIEW_MAX_SIDE = 512; // small copy for the quick preview while the sliders move
const QUICK_PREVIEW_DELAY = 150; // ms after the last change: the small copy, painted to look like the saved one
const FULL_PREVIEW_DELAY = 500; // ms after the last change: the saved size itself, so the preview is exact
const FINAL_MAX_SIDE = 1024; // size of the saved artwork (long side)
const STYLE_SAMPLE_SIDE = 128; // enough pixels to get the painting's colors
const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // photos up to 10 MB
const MAX_UPLOAD_BYTES = 1024 * 1024; // the server accepts up to 1 MB
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Saved slider values without the empty ones (an old save may not have all three)
function pickDefined(values) {
  return Object.fromEntries(
    Object.entries(values ?? {}).filter(([, value]) => value !== null && value !== undefined)
  );
}

// ---------- Image helpers ----------

async function loadPhoto(file) {
  // createImageBitmap also fixes the rotation of phone photos (EXIF)
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // try the old way below
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadCorsImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // needed so the canvas can read the pixels
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the style painting.'));
    img.src = src;
  });
}

// Makes the image smaller (long side = maxSide) and returns its pixels
function toImageData(source, maxSide) {
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

function drawPixels(canvas, width, height, buffer) {
  canvas.width = width;
  canvas.height = height;
  const pixels = new ImageData(new Uint8ClampedArray(buffer), width, height);
  canvas.getContext('2d').putImageData(pixels, 0, 0);
}

function closePhoto(photo) {
  if (photo && typeof photo.close === 'function') photo.close();
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

// The photo at the studio's working size (ImageData), as a JPEG under 1 MB (kept so the painting
// can be edited later without holding an open ImageBitmap in GPU memory)
async function imageDataToJpeg(pixels) {
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  canvas.getContext('2d').putImageData(pixels, 0, 0);
  return toJpegUnderLimit(canvas);
}

// JPEG quality 0.92 first (keeps the brush edges and the canvas grain; a 1024 px painting is about 160 KB);
// if the file is still over 1 MB we lower the quality
async function toJpegUnderLimit(canvas) {
  for (const quality of [0.92, 0.85, 0.75, 0.65, 0.5]) {
    const blob = await canvasToBlob(canvas, quality);
    if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new Error('The image is too large to save. Try a smaller photo.');
}

// ---------- Talking to the worker ----------

function usePaintWorker(active, onError) {
  const workerRef = useRef(null);
  const pending = useRef(new Map());
  const nextId = useRef(1);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  // Start the worker when the modal opens, stop it when it closes or unmounts
  useEffect(() => {
    if (!active) return undefined;
    const requests = pending.current;
    const failAll = (message) => {
      requests.forEach((r) => r.reject(new Error(message)));
      requests.clear();
    };

    let worker;
    try {
      worker = new Worker(new URL('../../utils/paintify/paintify.worker.js', import.meta.url), {
        type: 'module',
      });
    } catch {
      onErrorRef.current?.('The painting engine could not start. Please try again.');
      return undefined;
    }

    worker.onmessage = (event) => {
      const { id, error, ...result } = event.data;
      const request = requests.get(id);
      if (!request) return;
      requests.delete(id);
      if (error) request.reject(new Error(error));
      else request.resolve(result);
    };
    worker.onerror = (event) => {
      event.preventDefault?.();
      const message = event.message || 'The painting engine crashed. Please try again.';
      failAll(message);
      onErrorRef.current?.(message);
    };
    worker.onmessageerror = () => {
      const message = 'Could not read the painted image from the worker. Please try again.';
      failAll(message);
      onErrorRef.current?.(message);
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
      failAll('cancelled');
    };
  }, [active]);

  // Sends a copy of the pixels to the worker and waits for the painted result
  return useCallback((imageData, style, options) => {
    const worker = workerRef.current;
    if (!worker) return Promise.reject(new Error('The painting engine is not ready.'));
    const id = nextId.current++;
    const buffer = imageData.data.slice().buffer;
    const stylePayload = style ? { key: style.key, buffer: style.data.slice().buffer } : null;
    return new Promise((resolve, reject) => {
      pending.current.set(id, { resolve, reject });
      try {
        worker.postMessage(
          {
            id,
            width: imageData.width,
            height: imageData.height,
            buffer,
            style: stylePayload,
            options,
          },
          [buffer]
        );
      } catch (err) {
        pending.current.delete(id);
        reject(err instanceof Error ? err : new Error('Failed to send image to worker.'));
      }
    });
  }, []);
}

// ---------- Small UI parts ----------

function Slider({ label, value, min, max, step, onChange, display }) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <label className="block">
      <span className="flex justify-between text-sm text-ink">
        <span>{label}</span>
        <span className="tabular-nums text-ink-soft">{display(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--slider-pct': `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
        className="museum-slider mt-2 w-full"
      />
    </label>
  );
}

// Search the collection to use any painting as the style
function StyleSearch({ onPick }) {
  const [q, setQ] = useState('');
  const { items, incomplete, loading, error, retry } = useCollectionSearch({ q, limit: 8 });
  return (
    <div className="mt-2.5 space-y-2 rounded-xl border border-ink/15 bg-cream-dark/45 p-3">
      <SearchBar value={q} onSearch={setQ} placeholder="Search a painting…" />
      {q && (
        <ArtworkGrid
          artworks={items}
          loading={loading}
          error={error}
          onRetry={retry}
          incomplete={incomplete}
          onSelect={onPick}
          columns="grid-cols-4"
          emptyText="No paintings found."
        />
      )}
    </div>
  );
}

// ---------- Main component ----------

export default function PhotoStudio({
  open,
  onClose,
  onSave,
  initialStyle,
  saveLabel = 'Hang on the wall',
  editArtwork = null,
}) {
  const handleWorkerError = useCallback((message) => {
    setBusy('');
    setError(message);
  }, []);
  const paint = usePaintWorker(open, handleWorkerError);
  const previewCanvas = useRef(null);
  const originalCanvas = useRef(null);
  const styleCache = useRef(new Map());
  const photoChanged = useRef(false); // editing: a new photo replaces the saved original

  const [photoPreview, setPhotoPreview] = useState(null); // small ImageData
  const [photoFull, setPhotoFull] = useState(null); // ImageData at the saved size (1024 px)
  const [photoName, setPhotoName] = useState('');
  const [styles, setStyles] = useState(STYLE_SUGGESTIONS);
  const [style, setStyle] = useState(initialStyle || STYLE_SUGGESTIONS[0]);
  const [styleData, setStyleData] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [options, setOptions] = useState(DEFAULT_PAINT_OPTIONS);
  const [showOriginal, setShowOriginal] = useState(false); // before / after switch
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(''); // '', 'opening' (loading a saved photo), 'preview' or 'saving'
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(''); // e.g. "several files dropped, we used the first"
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0); // dragenter/dragleave also fire for child elements
  const saving = busy === 'saving';

  // initialStyle and editArtwork can be new objects on every render, so we only watch their ids
  const initialStyleRef = useRef(initialStyle);
  initialStyleRef.current = initialStyle;
  const initialStyleId = initialStyle?.metObjectId;
  const editRef = useRef(editArtwork);
  editRef.current = editArtwork;
  const editId = editArtwork?.userArtworkId ?? null;
  const editing = Boolean(editId);

  // Start clean every time the modal opens
  useEffect(() => {
    if (!open) return;
    const edit = editRef.current;
    const first = edit?.styleMetObjectId
      ? (STYLE_SUGGESTIONS.find((s) => s.metObjectId === edit.styleMetObjectId) ?? {
          metObjectId: edit.styleMetObjectId,
          title: '',
          artist: '',
        })
      : initialStyleRef.current;
    const isNew = first && !STYLE_SUGGESTIONS.some((s) => s.metObjectId === first.metObjectId);
    setStyles(isNew ? [first, ...STYLE_SUGGESTIONS] : STYLE_SUGGESTIONS);
    setStyle(first || STYLE_SUGGESTIONS[0]);
    setPhotoPreview(null);
    setPhotoFull(null);
    setPhotoName('');
    photoChanged.current = false;
    setOptions({ ...DEFAULT_PAINT_OPTIONS, ...pickDefined(edit?.settings) });
    setShowOriginal(false);
    setShowSearch(false);
    setTitle(edit?.title ?? '');
    setError('');
    setNotice('');
    setDragOver(false);
    dragDepth.current = 0;
    setBusy(edit ? 'opening' : '');
  }, [open, initialStyleId, editId]);

  // Editing: load the saved original photo, and the style painting's name when it is not a suggestion
  useEffect(() => {
    if (!open || !editId) return undefined;
    const controller = new AbortController();
    getUserArtworkOriginal(editId, { signal: controller.signal })
      .then((blob) => loadPhoto(blob))
      .then((photo) => {
        try {
          if (controller.signal.aborted) return;
          showPhoto(photo);
          setBusy('');
        } finally {
          closePhoto(photo);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || isCanceled(err)) return;
        setBusy('');
        setError(getErrorMessage(err, 'Your saved photo could not be loaded. Please try again.'));
      });

    const styleId = editRef.current?.styleMetObjectId;
    if (styleId && !STYLE_SUGGESTIONS.some((s) => s.metObjectId === styleId)) {
      getArtwork(styleId)
        .then((art) => {
          if (controller.signal.aborted) return;
          const named = { metObjectId: styleId, title: art.title, artist: art.artist };
          setStyles((old) => old.map((s) => (s.metObjectId === styleId ? named : s)));
          setStyle((old) => (old?.metObjectId === styleId ? named : old));
        })
        .catch(() => {}); // the name is only a label; the painting itself still loads by id
    }
    return () => controller.abort();
  }, [open, editId]);

  // Close with the Esc key (not while saving)
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && busy !== 'saving' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  // Load the pixels of the chosen style painting (we keep them in a cache)
  useEffect(() => {
    if (!open || !style) return undefined;
    let active = true;
    const key = `met:${style.metObjectId}`;
    const cached = styleCache.current.get(key);
    if (cached) {
      setStyleData(cached);
      return undefined;
    }
    setStyleData(null);
    loadCorsImage(metImageUrl(style.metObjectId, 'small'))
      .then((img) => {
        const data = { key, data: toImageData(img, STYLE_SAMPLE_SIDE).data };
        styleCache.current.set(key, data);
        if (active) setStyleData(data);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [open, style]);

  // Draw the original photo for the "Before" view
  useEffect(() => {
    if (photoPreview && originalCanvas.current) {
      drawPixels(
        originalCanvas.current,
        photoPreview.width,
        photoPreview.height,
        photoPreview.data.slice().buffer
      );
    }
  }, [photoPreview]);

  // Update the preview when the photo, style or sliders change. First the small copy, with the brush and
  // the grain scaled down so it looks like the saved painting made smaller; then, once nothing has changed
  // for a moment, the saved size itself (the canvas shows it smaller), so what you see is what is saved.
  useEffect(() => {
    if (!open || !photoPreview || !photoFull || !styleData) return undefined;
    let active = true;
    const scale = photoPreview.width / photoFull.width;
    const render = async (pixels, pixelScale) => {
      const result = await paint(pixels, styleData, { ...options, scale: pixelScale });
      if (active && previewCanvas.current) {
        drawPixels(previewCanvas.current, result.width, result.height, result.buffer);
      }
    };
    const fail = (err) => {
      if (active && err.message !== 'cancelled') {
        setError(err.message);
        setBusy((b) => (b === 'preview' ? '' : b));
      }
    };
    const quick = setTimeout(() => {
      setBusy((b) => (b === 'saving' ? b : 'preview'));
      const work = scale < 1 ? render(photoPreview, scale) : render(photoFull, 1);
      work.catch(fail).finally(() => {
        if (active && scale >= 1) setBusy((b) => (b === 'preview' ? '' : b));
      });
    }, QUICK_PREVIEW_DELAY);
    const full =
      scale < 1 &&
      setTimeout(() => {
        render(photoFull, 1)
          .catch(fail)
          .finally(() => {
            if (active) setBusy((b) => (b === 'preview' ? '' : b));
          });
      }, FULL_PREVIEW_DELAY);
    return () => {
      active = false;
      clearTimeout(quick);
      if (full) clearTimeout(full);
    };
  }, [open, photoPreview, photoFull, styleData, options, paint]);

  // A new photo: extract a 1024 px copy (saved size) and a smaller copy for quick previews
  function showPhoto(photo) {
    setPhotoPreview(toImageData(photo, PREVIEW_MAX_SIDE));
    setPhotoFull(toImageData(photo, FINAL_MAX_SIDE));
  }

  // The same checks for a chosen and a dropped file
  async function acceptFile(file) {
    setError('');
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Please choose a JPG, PNG or WebP photo.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError('The photo is too big. The limit is 10 MB.');
      return;
    }
    try {
      const photo = await loadPhoto(file);
      try {
        showPhoto(photo);
      } finally {
        closePhoto(photo);
      }
      photoChanged.current = true;
      setPhotoName(file.name);
      setShowOriginal(false);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'My painting');
    } catch {
      setError('This photo could not be opened. Please try another one.');
    }
  }

  function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = ''; // so the same file can be chosen again
    setNotice('');
    if (file) acceptFile(file);
  }

  // Drag and drop: only drags that carry files light up the area (not text or images from the page)
  const carriesFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

  function handleDragEnter(event) {
    if (!carriesFiles(event) || saving) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragOver(true);
  }

  function handleDragOver(event) {
    if (!carriesFiles(event) || saving) return;
    event.preventDefault(); // allows the drop
    event.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(event) {
    if (!carriesFiles(event)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  }

  function handleDrop(event) {
    if (!carriesFiles(event)) return;
    event.preventDefault(); // otherwise the browser opens the file and leaves the page
    dragDepth.current = 0;
    setDragOver(false);
    if (saving) return;
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;
    setNotice(files.length > 1 ? 'You dropped several files; we used the first one.' : '');
    acceptFile(files[0]);
  }

  function pickStyle(artwork) {
    const picked = {
      metObjectId: artwork.metObjectId,
      title: artwork.title,
      artist: artwork.artist,
    };
    if (!styles.some((s) => s.metObjectId === picked.metObjectId))
      setStyles((old) => [picked, ...old]);
    setStyle(picked);
    setShowSearch(false);
  }

  async function handleSave() {
    if (!photoFull || !styleData) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please give your painting a title.');
      return;
    }
    setBusy('saving');
    setError('');
    try {
      // Make the final version at 1024 px
      const result = await paint(photoFull, styleData, { ...options, scale: 1 });
      const canvas = document.createElement('canvas');
      drawPixels(canvas, result.width, result.height, result.buffer);
      const blob = await toJpegUnderLimit(canvas);

      const form = new FormData();
      form.append('image', blob, 'painting.jpg');
      // The photo is sent again only when it is new (editing keeps the saved original otherwise)
      if (!editing || photoChanged.current) {
        form.append('original', await imageDataToJpeg(photoFull), 'original.jpg');
      }
      form.append('title', cleanTitle);
      form.append('styleMetObjectId', String(style.metObjectId));
      form.append('width', String(result.width));
      form.append('height', String(result.height));
      form.append('brushSize', String(options.brushSize));
      form.append('colorStrength', String(options.colorStrength));
      form.append('grain', String(options.grain));

      const saved = editing ? await updateUserArtwork(editId, form) : await uploadUserArtwork(form);
      setBusy('');
      onSave?.({ ...saved, styleTitle: style.title });
    } catch (err) {
      setBusy('');
      if (err.message === 'cancelled') return;
      setError(
        err?.response?.status === 401
          ? 'Please log in to save your painting.'
          : getErrorMessage(err, err.message)
      );
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-2 backdrop-blur-[2px] sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="photostudio-title"
        className="max-h-[95vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-ink/15 bg-cream p-4 shadow-2xl shadow-ink/30 sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-ink/10 pb-4">
          <div>
            <p className="text-xs font-medium tracking-widest text-brass uppercase">
              Browser Atelier
            </p>
            <h2 id="photostudio-title" className="mt-0.5 font-serif text-2xl text-ink sm:text-3xl">
              {editing ? 'Edit your painting' : 'PhotoStudio'}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              {editing
                ? 'Change the style, the sliders or the title. Every exhibition shows the new version.'
                : 'Turn your photo into a painting in the style of a Met masterpiece.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="rounded-full p-2 text-xl leading-none text-ink-soft transition-colors hover:bg-cream-dark hover:text-ink focus-visible:outline-2 focus-visible:outline-brass disabled:opacity-40"
          >
            ×
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
          {/* Preview with before / after */}
          <div>
            <div
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative flex min-h-72 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors ${
                dragOver ? 'border-brass bg-brass/10' : 'border-ink/15 bg-cream-dark/70'
              }`}
            >
              {busy === 'opening' ? (
                <p role="status" className="p-8 text-sm text-ink-soft">
                  Opening your photo…
                </p>
              ) : photoPreview ? (
                <>
                  <canvas
                    ref={previewCanvas}
                    className={`max-h-[60vh] max-w-full shadow-md shadow-ink/15 ${showOriginal ? 'hidden' : ''}`}
                    aria-label="Painted preview"
                  />
                  <canvas
                    ref={originalCanvas}
                    className={`max-h-[60vh] max-w-full shadow-md shadow-ink/15 ${showOriginal ? '' : 'hidden'}`}
                    aria-label="Original photo"
                  />
                </>
              ) : (
                <label className="flex cursor-pointer flex-col items-center gap-2.5 rounded-xl p-8 text-center text-ink-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-antique-gold">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-14 items-center justify-center rounded-full border border-antique-gold/35 bg-ivory/85 text-antique-gold shadow-sm shadow-ink/5"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="size-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
                      <circle cx="9" cy="10" r="1.5" />
                      <path d="m20.5 16-4.8-4.8a1.5 1.5 0 0 0-2.1 0L7 17.8" />
                    </svg>
                  </span>
                  <span className="font-serif text-lg text-ink">Choose a photo</span>
                  <span className="text-sm">or drag and drop it here</span>
                  <span className="text-xs text-ink-soft/80">JPG, PNG or WebP, up to 10 MB</span>
                  <input
                    type="file"
                    accept={ACCEPTED_TYPES.join(',')}
                    onChange={handleFile}
                    className="sr-only"
                  />
                </label>
              )}
              {dragOver && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-cream/85"
                >
                  <p className="font-serif text-2xl text-ink">Drop your photo here</p>
                </div>
              )}
              {busy && (
                <div className="absolute top-3 right-3 rounded-full border border-ink/10 bg-cream/95 px-3 py-1 text-xs font-medium text-ink shadow">
                  {saving ? 'Saving…' : busy === 'opening' ? 'Opening…' : 'Painting…'}
                </div>
              )}
            </div>

            {photoPreview && (
              <div className="mt-3 flex items-center justify-between text-sm">
                <div className="inline-flex overflow-hidden rounded-full border border-ink/20 bg-cream">
                  <button
                    type="button"
                    onClick={() => setShowOriginal(true)}
                    className={`px-3.5 py-1 text-xs font-medium transition-colors ${
                      showOriginal ? 'bg-ink text-cream' : 'text-ink hover:bg-cream-dark'
                    }`}
                  >
                    Before
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOriginal(false)}
                    className={`px-3.5 py-1 text-xs font-medium transition-colors ${
                      showOriginal ? 'text-ink hover:bg-cream-dark' : 'bg-ink text-cream'
                    }`}
                  >
                    After
                  </button>
                </div>
                <label className="cursor-pointer rounded text-xs font-medium text-ink-soft underline underline-offset-2 transition-colors hover:text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brass">
                  Change photo
                  <input
                    type="file"
                    accept={ACCEPTED_TYPES.join(',')}
                    onChange={handleFile}
                    className="sr-only"
                  />
                </label>
              </div>
            )}
            {photoName && <p className="mt-1.5 truncate text-xs text-ink-soft">{photoName}</p>}
            {notice && (
              <p role="status" className="mt-2 text-sm text-ink-soft">
                {notice}
              </p>
            )}

            <p className="mt-4 border-t border-ink/10 pt-3 text-[11px] leading-relaxed text-ink-soft/85">
              Paintings in a published exhibition are visible to all visitors. Your original photo
              stays private so you can re-edit later. Please ensure anyone pictured has given
              consent.
            </p>
          </div>

          {/* Settings */}
          <div className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-xs font-medium tracking-widest text-brass uppercase">
                Style painting
              </legend>
              <div className="grid grid-cols-4 gap-2">
                {styles.map((s) => (
                  <button
                    key={s.metObjectId}
                    type="button"
                    title={`${s.title}${s.artist ? ` — ${s.artist}` : ''}`}
                    onClick={() => setStyle(s)}
                    aria-pressed={style?.metObjectId === s.metObjectId}
                    className={`aspect-square overflow-hidden rounded-xl border-2 transition ${
                      style?.metObjectId === s.metObjectId
                        ? 'border-brass ring-2 ring-brass/40'
                        : 'border-ink/10 hover:border-ink/30'
                    }`}
                  >
                    <img
                      src={metImageUrl(s.metObjectId, 'small')}
                      alt={s.title}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
              {style && (
                <p className="mt-1.5 text-xs text-ink-soft">
                  <span className="font-medium text-ink">{style.title}</span>
                  {style.artist ? ` — ${style.artist}` : ''}
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowSearch((v) => !v)}
                className="mt-1.5 text-xs font-medium text-ink-soft underline underline-offset-2 transition-colors hover:text-brass"
              >
                {showSearch ? 'Hide search' : 'Search for another painting'}
              </button>
              {showSearch && <StyleSearch onPick={pickStyle} />}
            </fieldset>

            <Slider
              label="Brush size"
              value={options.brushSize}
              min={2}
              max={6}
              step={1}
              display={(v) => `${v} px`}
              onChange={(v) => setOptions((o) => ({ ...o, brushSize: v }))}
            />
            <Slider
              label="Color transfer"
              value={options.colorStrength}
              min={0}
              max={1}
              step={0.05}
              display={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => setOptions((o) => ({ ...o, colorStrength: v }))}
            />
            <Slider
              label="Canvas texture"
              value={options.grain}
              min={0}
              max={1}
              step={0.05}
              display={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => setOptions((o) => ({ ...o, grain: v }))}
            />

            <label className="block">
              <span className="text-sm font-medium text-ink">Title</span>
              <input
                type="text"
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="My painting"
                className="mt-1 w-full rounded-lg border border-ink/20 bg-cream px-3 py-2 text-ink placeholder:text-ink-soft/60 focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-700/25 bg-red-700/5 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <div className="flex gap-3 pt-1">
              <Button
                onClick={handleSave}
                disabled={!photoFull || !styleData || saving}
                loading={saving}
                className="flex-1"
              >
                {saving ? 'Saving…' : saveLabel}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setOptions(DEFAULT_PAINT_OPTIONS)}
                disabled={saving}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
