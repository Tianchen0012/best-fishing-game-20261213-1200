// audio.js — every sound in Duskwater is synthesised with WebAudio; no audio files.
// Gentle plucked-string melody over water lapping, crickets as night falls,
// and small honest noises for casting, nibbles, bites, reels and catches.

let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;
let musicTimer = null;
let cricketTimer = null;
let dusk01 = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startWater();
  scheduleMusic();
  scheduleCrickets();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.linearRampToValueAtTime(m ? 0 : 0.9, ctx.currentTime + 0.15);
}
export function isMuted() { return muted; }
export function setDusk(v) { dusk01 = v; }

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

// Water lapping: looped filtered noise, slowly breathing in volume and brightness.
function startWater() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.045;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(gain.gain);
  const lfo2 = ctx.createOscillator();
  lfo2.frequency.value = 0.07;
  const lfo2Gain = ctx.createGain();
  lfo2Gain.gain.value = 140;
  lfo2.connect(lfo2Gain).connect(filter.frequency);
  src.connect(filter).connect(gain).connect(master);
  src.start(); lfo.start(); lfo2.start();
  ambientNodes = { src, gain };
}

// A soft plucked note (triangle + a whisper of harmonic), like a thumb on a string.
function pluck(freq, when, dur = 1.6, vol = 0.16) {
  if (!ctx) return;
  const t = when ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  const harm = ctx.createOscillator();
  harm.type = 'sine';
  harm.frequency.value = freq * 2;
  const g = ctx.createGain();
  const hg = ctx.createGain();
  hg.gain.value = 0.25;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); harm.connect(hg).connect(g);
  g.connect(master);
  osc.start(t); harm.start(t);
  osc.stop(t + dur + 0.05); harm.stop(t + dur + 0.05);
}

// Slow pentatonic wander, sparser and lower as the light goes.
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
let scaleStep = 3;
function scheduleMusic() {
  const play = () => {
    if (ctx && !muted) {
      scaleStep = Math.max(0, Math.min(SCALE.length - 1,
        scaleStep + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      pluck(SCALE[scaleStep] * (dusk01 > 0.7 && Math.random() < 0.4 ? 0.5 : 1),
        ctx.currentTime, 2.2, 0.07);
      if (Math.random() < 0.3) {
        pluck(SCALE[Math.max(0, scaleStep - 2)] / 2, ctx.currentTime + 0.02, 2.6, 0.05);
      }
    }
    musicTimer = setTimeout(play, 1400 + Math.random() * 2600 + dusk01 * 1600);
  };
  musicTimer = setTimeout(play, 900);
}

function scheduleCrickets() {
  const chirp = () => {
    if (ctx && !muted && dusk01 > 0.45) {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 4200 + Math.random() * 600;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      const pulses = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < pulses; i++) {
        g.gain.linearRampToValueAtTime(0.012 * dusk01, t + i * 0.07 + 0.02);
        g.gain.linearRampToValueAtTime(0, t + i * 0.07 + 0.055);
      }
      osc.connect(g).connect(master);
      osc.start(t); osc.stop(t + pulses * 0.07 + 0.1);
    }
    cricketTimer = setTimeout(chirp, 500 + Math.random() * 1800);
  };
  cricketTimer = setTimeout(chirp, 1500);
}

// ---- one-shot effects -------------------------------------------------------

function burst({ dur = 0.2, freq = 800, q = 1, vol = 0.2, type = 'bandpass', sweepTo = null }) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t); src.stop(t + dur + 0.05);
}

function tone({ freq = 440, sweepTo = null, dur = 0.2, vol = 0.15, type = 'sine', delay = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

export const sfx = {
  castCharge() { tone({ freq: 300, sweepTo: 520, dur: 0.35, vol: 0.05 }); },
  castThrow() { burst({ dur: 0.35, freq: 500, sweepTo: 1800, vol: 0.12, q: 2 }); },
  plip() {
    tone({ freq: 700, sweepTo: 240, dur: 0.16, vol: 0.16 });
    burst({ dur: 0.12, freq: 1400, vol: 0.06, type: 'highpass' });
  },
  nibble() { tone({ freq: 950, sweepTo: 620, dur: 0.07, vol: 0.07 }); },
  bite() {
    burst({ dur: 0.3, freq: 900, sweepTo: 300, vol: 0.28, type: 'lowpass' });
    tone({ freq: 520, sweepTo: 980, dur: 0.14, vol: 0.14, type: 'triangle' });
  },
  hook() { tone({ freq: 660, sweepTo: 990, dur: 0.12, vol: 0.16, type: 'triangle' }); },
  miss() { tone({ freq: 380, sweepTo: 210, dur: 0.3, vol: 0.1, type: 'triangle' }); },
  reelTick(fast) { burst({ dur: 0.03, freq: fast ? 2600 : 1900, vol: 0.05, q: 6 }); },
  splash(big) {
    burst({ dur: big ? 0.5 : 0.25, freq: big ? 700 : 1100, sweepTo: 250, vol: big ? 0.3 : 0.16, type: 'lowpass' });
  },
  snap() {
    burst({ dur: 0.08, freq: 3200, vol: 0.25, q: 3 });
    tone({ freq: 440, sweepTo: 160, dur: 0.5, vol: 0.12, type: 'triangle', delay: 0.08 });
  },
  coin() {
    tone({ freq: 1320, dur: 0.09, vol: 0.1, type: 'square' });
    tone({ freq: 1760, dur: 0.16, vol: 0.09, type: 'square', delay: 0.07 });
  },
  buy() { sfx.coin(); pluck(523.25, ctx ? ctx.currentTime + 0.05 : 0, 1.2, 0.12); },
  denied() { tone({ freq: 200, sweepTo: 150, dur: 0.18, vol: 0.1, type: 'square' }); },
  // Catch fanfare grows with rarity: a little arpeggio, longer for legends.
  catchFanfare(stars) {
    const base = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    const n = 2 + stars;
    for (let i = 0; i < n; i++) {
      pluck(base[Math.min(i, base.length - 1)], ctx ? ctx.currentTime + i * 0.11 : 0, 1.8, 0.15);
    }
    if (stars >= 4) tone({ freq: 2093, dur: 0.7, vol: 0.06, delay: n * 0.11 });
  },
  dayEnd() {
    [392, 329.63, 261.63, 220].forEach((f, i) =>
      pluck(f, ctx ? ctx.currentTime + i * 0.34 : 0, 2.4, 0.13));
  },
};
