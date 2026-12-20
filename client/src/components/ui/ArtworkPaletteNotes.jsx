// Displays an artwork's dominant tones as named museum pigments (e.g. "Cobalt Blue", "Ochre Gold")
// with optional browser text-to-speech playback for color-blind and low-vision visitors.
import { useEffect, useState } from 'react';
import { extractArtworkPalette } from '../../utils/artworkPalette.js';

export default function ArtworkPaletteNotes({ imageUrl, title, compact = false, className = '' }) {
  const [palette, setPalette] = useState(null);
  const [speaking, setSpeaking] = useState(false);

  const canSpeak =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function';

  useEffect(() => {
    let active = true;
    setPalette(null);
    if (!imageUrl) return undefined;
    extractArtworkPalette(imageUrl, 4).then((result) => {
      if (active) setPalette(result);
    });
    return () => {
      active = false;
      if (canSpeak) window.speechSynthesis.cancel();
    };
  }, [imageUrl, canSpeak]);

  function toggleSpeech() {
    if (!canSpeak || !palette?.length) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const names = palette.map((p) => p.name).join(', ');
    const utterance = new window.SpeechSynthesisUtterance(
      `${title ? `${title}. ` : ''}Dominant colors in this artwork: ${names}.`
    );
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  if (!palette) {
    return (
      <div className={`text-xs text-ink-soft ${className}`} role="status">
        Analyzing artwork palette…
      </div>
    );
  }

  if (palette.length === 0) return null;

  return (
    <div
      className={`rounded-xl border border-ink/15 bg-ivory/90 ${compact ? 'p-3' : 'p-4'} ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium tracking-[0.2em] text-ink-soft uppercase">
          Color notes
        </p>
        {canSpeak && (
          <button
            type="button"
            onClick={toggleSpeech}
            className="text-xs font-medium text-ink underline decoration-antique-gold underline-offset-4 hover:text-slate-blue focus-visible:outline-2 focus-visible:outline-antique-gold"
          >
            {speaking ? 'Stop audio' : 'Read colors aloud'}
          </button>
        )}
      </div>

      <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="Dominant colors in this artwork">
        {palette.map((tone) => (
          <li
            key={tone.name}
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-sand/45 py-1 pr-3 pl-1.5 text-xs text-ink"
          >
            <span
              aria-hidden="true"
              className="size-4 shrink-0 rounded-full border border-ink/25"
              style={{ backgroundColor: tone.hex }}
            />
            <span className="font-medium">{tone.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
