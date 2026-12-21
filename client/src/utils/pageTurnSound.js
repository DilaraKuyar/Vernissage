// Short, realistic heavy art-book paper page-turn sound synthesized via Web Audio API.
// Zero external audio files needed; works offline and cleanly no-ops in headless/test environments.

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

function createPaperNoiseBuffer(ctx, durationSec) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Warm pink-weighted noise modulated with subtle micro-fiber texture like fine archival paper
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.996 * b0 + white * 0.032;
    b1 = 0.982 * b1 + white * 0.038;
    b2 = 0.945 * b2 + white * 0.054;
    const flutter = 0.85 + 0.15 * Math.sin((i / ctx.sampleRate) * 95);
    data[i] = (b0 + b1 + b2 + white * 0.16) * 0.56 * flutter;
  }
  return buffer;
}

// Delicate short paper-edge whisper when grabbing a corner.
export function playPaperPeelSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = createPaperNoiseBuffer(ctx, 0.08);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(1450, now + 0.07);
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.08);
  } catch {
    // Ignore autoplay-restricted audio context errors
  }
}

// Short, tactile matte-paper page turn: crisp corner lift + smooth arc swish + soft page settle.
export function playPageTurnSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.34;
    const noise = createPaperNoiseBuffer(ctx, duration);

    // Layer 1: High-mid crisp paper fiber swish
    const swishSrc = ctx.createBufferSource();
    swishSrc.buffer = noise;

    const swishFilter = ctx.createBiquadFilter();
    swishFilter.type = 'bandpass';
    swishFilter.frequency.setValueAtTime(1150, now);
    swishFilter.frequency.exponentialRampToValueAtTime(2600, now + 0.12);
    swishFilter.frequency.exponentialRampToValueAtTime(680, now + 0.31);
    swishFilter.Q.value = 0.9;

    const swishGain = ctx.createGain();
    swishGain.gain.setValueAtTime(0.001, now);
    swishGain.gain.linearRampToValueAtTime(0.2, now + 0.045);
    swishGain.gain.linearRampToValueAtTime(0.14, now + 0.18);
    swishGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    swishSrc.connect(swishFilter);
    swishFilter.connect(swishGain);
    swishGain.connect(ctx.destination);
    swishSrc.start(now);
    swishSrc.stop(now + duration);

    // Layer 2: Soft low-mid settle thump as the leaf rests gently onto the opposite page
    const settleSrc = ctx.createBufferSource();
    settleSrc.buffer = createPaperNoiseBuffer(ctx, 0.11);

    const settleFilter = ctx.createBiquadFilter();
    settleFilter.type = 'lowpass';
    settleFilter.frequency.setValueAtTime(520, now + 0.21);

    const settleGain = ctx.createGain();
    settleGain.gain.setValueAtTime(0.001, now + 0.21);
    settleGain.gain.linearRampToValueAtTime(0.11, now + 0.24);
    settleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    settleSrc.connect(settleFilter);
    settleFilter.connect(settleGain);
    settleGain.connect(ctx.destination);
    settleSrc.start(now + 0.21);
    settleSrc.stop(now + 0.32);
  } catch {
    // Ignore audio errors
  }
}
