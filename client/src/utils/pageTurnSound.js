// Realistic heavy art-book paper page-turn sound synthesized via Web Audio API.
// Zero external audio assets needed; works offline and cleanly no-ops in headless/test environments.

let sharedCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function createNoiseBuffer(ctx, durationSec) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Pink-ish weighted noise feels much more like matte rag paper than harsh white noise
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.14) * 0.55;
  }
  return buffer;
}

// Delicate short paper-edge rustle when the user grabs a corner to begin peeling.
export function playPaperPeelSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 0.09);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.08);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.09);
  } catch {
    // Ignore audio context errors on restricted autoplay devices
  }
}

// Full heavy matte-paper page turn: lift rustle + smooth air arc + gentle landing settle.
export function playPageTurnSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.44;
    const noise = createNoiseBuffer(ctx, duration);

    // Layer 1: Primary paper arc sweep
    const arcSrc = ctx.createBufferSource();
    arcSrc.buffer = noise;

    const arcFilter = ctx.createBiquadFilter();
    arcFilter.type = 'bandpass';
    arcFilter.frequency.setValueAtTime(900, now);
    arcFilter.frequency.exponentialRampToValueAtTime(2100, now + 0.16);
    arcFilter.frequency.exponentialRampToValueAtTime(520, now + 0.41);
    arcFilter.Q.value = 0.95;

    const arcGain = ctx.createGain();
    arcGain.gain.setValueAtTime(0.001, now);
    arcGain.gain.linearRampToValueAtTime(0.18, now + 0.06);
    arcGain.gain.linearRampToValueAtTime(0.13, now + 0.24);
    arcGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    arcSrc.connect(arcFilter);
    arcFilter.connect(arcGain);
    arcGain.connect(ctx.destination);
    arcSrc.start(now);
    arcSrc.stop(now + duration);

    // Layer 2: Soft low-mid settle as the heavy leaf rests on the opposite page
    const settleSrc = ctx.createBufferSource();
    settleSrc.buffer = createNoiseBuffer(ctx, 0.14);

    const settleFilter = ctx.createBiquadFilter();
    settleFilter.type = 'lowpass';
    settleFilter.frequency.setValueAtTime(480, now + 0.28);

    const settleGain = ctx.createGain();
    settleGain.gain.setValueAtTime(0.001, now + 0.28);
    settleGain.gain.linearRampToValueAtTime(0.11, now + 0.31);
    settleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.41);

    settleSrc.connect(settleFilter);
    settleFilter.connect(settleGain);
    settleGain.connect(ctx.destination);
    settleSrc.start(now + 0.28);
    settleSrc.stop(now + 0.42);
  } catch {
    // Ignore audio errors
  }
}
