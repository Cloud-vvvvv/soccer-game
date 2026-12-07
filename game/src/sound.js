// Synthesized WebAudio sounds — no audio files, no network.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

let ctx = null;
let muted = false;

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function ac() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch (_) { return null; }
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g); g.connect(c.destination);
  o.start(); o.stop(c.currentTime + dur);
}

function noise(dur, vol = 0.2, freq = 1200) {
  const c = ac(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start();
}

export const sfx = {
  click() { tone(660, 0.06, 'square', 0.08); },
  kick() { tone(140, 0.12, 'sine', 0.3, 60); noise(0.08, 0.15, 900); },
  goal() {
    tone(523, 0.18, 'triangle', 0.2); setTimeout(() => tone(659, 0.18, 'triangle', 0.2), 120);
    setTimeout(() => tone(784, 0.35, 'triangle', 0.22), 240);
    noise(0.9, 0.22, 1600);
  },
  save() { tone(220, 0.15, 'sawtooth', 0.12, 110); noise(0.15, 0.18, 500); },
  post() { tone(880, 0.25, 'square', 0.12, 620); },
  whistle(long = false) {
    tone(2200, long ? 0.7 : 0.25, 'square', 0.1);
    if (long) setTimeout(() => tone(2200, 0.5, 'square', 0.1), 750);
  },
  cheer() { noise(1.2, 0.25, 1400); },
  denied() { tone(180, 0.2, 'sawtooth', 0.1, 120); },
};
