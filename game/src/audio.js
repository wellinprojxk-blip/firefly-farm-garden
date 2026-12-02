// audio.js — small procedural night sounds, synthesised in the browser; no files, no network.
// The context only starts after the player's first click, as browsers require.

let ctx = null;
let master = null;
let muted = false;

export function initAudio() {
  if (ctx) return ctx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  ctx = new AudioCtx();
  master = ctx.createGain();
  master.gain.value = 0.22;
  master.connect(ctx.destination);
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.22;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, { type = 'sine', gain = 0.5, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.2, freq = 900 } = {}) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(master);
  src.start();
}

const SFX = {
  plant: () => { tone(320, 0.12, { type: 'triangle', gain: 0.4, slide: 120 }); noise(0.14, { gain: 0.12, freq: 500 }); },
  water: () => { noise(0.45, { gain: 0.18, freq: 1600 }); tone(660, 0.2, { type: 'sine', gain: 0.15, slide: -160 }); },
  harvest: () => { tone(660, 0.12, { gain: 0.4 }); tone(880, 0.18, { gain: 0.3, delay: 0.07 }); },
  coin: () => { tone(1046, 0.09, { type: 'triangle', gain: 0.35 }); tone(1568, 0.16, { type: 'triangle', gain: 0.25, delay: 0.06 }); },
  night: () => { tone(196, 0.7, { type: 'sine', gain: 0.3, slide: -60 }); tone(392, 0.5, { gain: 0.12, delay: 0.15 }); },
  firefly: () => { tone(1320, 0.16, { gain: 0.25, slide: 300 }); },
  shoo: () => { noise(0.22, { gain: 0.16, freq: 2400 }); },
  error: () => { tone(180, 0.14, { type: 'square', gain: 0.15, slide: -40 }); },
  festival: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, { gain: 0.28, delay: i * 0.12 })); },
};

export function play(name) {
  const fn = SFX[name];
  if (fn) fn();
}
