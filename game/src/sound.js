// Synthesised sound for The Brass Atlas: no audio files, just Web Audio
// oscillators and filtered noise — soft footsteps on stone, a brass key
// chime, a paper-and-bells star chart, the warden's alarm clank and a
// small fanfare when a wing is charted. Starts on first interaction.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

function tone(freq, at, dur, type = 'sine', gain = 0.16, slideTo = null) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(master);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

function noiseBurst(at, dur, freq, gain = 0.1) {
  if (!ctx || muted) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(at);
}

export function playEvent(name) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'step':
      noiseBurst(t, 0.05, 420 + Math.random() * 160, 0.035);
      break;
    case 'key':
      tone(1318, t, 0.22, 'triangle', 0.16);
      tone(1760, t + 0.09, 0.3, 'triangle', 0.16);
      tone(2637, t + 0.18, 0.38, 'sine', 0.1);
      break;
    case 'chart':
      [880, 1108, 1318, 1760].forEach((f, i) => tone(f, t + i * 0.07, 0.24, 'sine', 0.11));
      noiseBurst(t, 0.16, 2600, 0.05);
      break;
    case 'locked':
      tone(196, t, 0.16, 'square', 0.07);
      tone(147, t + 0.13, 0.22, 'square', 0.07);
      noiseBurst(t, 0.08, 900, 0.08);
      break;
    case 'caught':
      tone(392, t, 0.3, 'sawtooth', 0.12, 155);
      noiseBurst(t, 0.22, 700, 0.14);
      tone(1046, t + 0.05, 0.18, 'square', 0.06);
      break;
    case 'hint':
      tone(1568, t, 0.4, 'sine', 0.09, 2093);
      break;
    case 'chalk':
      noiseBurst(t, 0.09, 3400, 0.07);
      break;
    case 'wing-clear':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.11, 0.34, 'triangle', 0.14));
      break;
    case 'won':
      [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, t + i * 0.14, 0.42, 'triangle', 0.15));
      tone(262, t, 1.4, 'sine', 0.1);
      break;
    default:
      break;
  }
}
