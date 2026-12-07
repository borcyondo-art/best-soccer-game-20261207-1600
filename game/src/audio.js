// Sunset Strikers: every sound is synthesized with WebAudio. No audio files,
// no network. The context is created on the first user gesture.

let ctx = null;
let muted = false;
let cheerNodes = [];

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopCheer();
  return muted;
}

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch (_err) {
    ctx = null;
  }
}

function ready() {
  return ctx && !muted && ctx.state === 'running';
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ready()) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (_err) {
    /* sound is decoration; never break the game */
  }
}

function noiseBurst(dur, gain, filterFreq) {
  if (!ready()) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t0);
  } catch (_err) {
    /* sound is decoration */
  }
}

export function playKick(power) {
  tone(150, 0.09, 'sine', 0.35 * power + 0.1, 55);
  noiseBurst(0.05, 0.12, 900);
}

export function playBounce() {
  tone(190, 0.06, 'sine', 0.16, 90);
}

export function playWhistle(long) {
  if (!ready()) return;
  tone(2350, long ? 0.7 : 0.28, 'square', 0.06);
  tone(2380, long ? 0.7 : 0.28, 'square', 0.05);
}

export function playClick() {
  tone(660, 0.05, 'triangle', 0.12);
}

export function playTackle() {
  noiseBurst(0.08, 0.2, 500);
}

export function startCheer() {
  if (!ready()) return;
  stopCheer();
  try {
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 2.4);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06; // brown-ish roar
      data[i] = last * 3.2 * Math.min(1, i / 4000) * (1 - i / len * 0.6);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = false;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const amp = ctx.createGain();
    amp.gain.value = 0.5;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t0);
    cheerNodes.push(src);
    src.onended = () => {
      cheerNodes = cheerNodes.filter((n) => n !== src);
    };
  } catch (_err) {
    /* sound is decoration */
  }
}

export function stopCheer() {
  for (const n of cheerNodes) {
    try {
      n.stop();
    } catch (_err) {
      /* already stopped */
    }
  }
  cheerNodes = [];
}
