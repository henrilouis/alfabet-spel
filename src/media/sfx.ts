import { audioContext, ensureRunning } from './speech.ts';

function noiseBuffer(ctx: AudioContext, seconds: number) {
  const buf = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export async function snap(delay = 0) {
  const ctx = audioContext();
  if (!ctx) return;
  await ensureRunning();
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.05);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400 + Math.random() * 800;
  bp.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start(t);
  const o = ctx.createOscillator();
  const og = ctx.createGain();
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.06);
  og.gain.setValueAtTime(0.25, t);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(og).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.1);
}

export async function whoosh(duration = 1.6) {
  const ctx = audioContext();
  if (!ctx) return;
  await ensureRunning();
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, duration);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(200, t);
  lp.frequency.exponentialRampToValueAtTime(3000, t + duration * 0.8);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.6, t + 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(lp).connect(g).connect(ctx.destination);
  src.start(t);
}

export async function fanfare(delay = 0) {
  const ctx = audioContext();
  if (!ctx) return;
  await ensureRunning();
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    const t = ctx.currentTime + delay + i * 0.11;
    const len = i === notes.length - 1 ? 0.6 : 0.16;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + len + 0.05);
  });
}

export async function pop(delay = 0) {
  const ctx = audioContext();
  if (!ctx) return;
  await ensureRunning();
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.4);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1200;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.7, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  src.connect(lp).connect(g).connect(ctx.destination);
  src.start(t);
}

interface Tone {
  type?: OscillatorType;
  from: number;
  to?: number;
  start?: number;
  length: number;
  volume: number;
}

function tone(ctx: AudioContext, { type = 'triangle', from, to = from, start = 0, length, volume }: Tone) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, start);
  o.frequency.exponentialRampToValueAtTime(to, start + length);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  g.gain.setValueAtTime(volume, start + length * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(g).connect(ctx.destination);
  o.start(start);
  o.stop(start + length + 0.05);
}

async function tones(list: Tone[], delay = 0) {
  const ctx = audioContext();
  if (!ctx) return;
  await ensureRunning();
  list.forEach((n) => tone(ctx, { ...n, start: ctx.currentTime + delay + (n.start ?? 0) }));
}

export function siren(delay = 0) {
  return tones(
    [0, 1, 2, 3].map((i) => ({ from: i % 2 ? 585 : 440, start: i * 0.32, length: 0.32, volume: 0.16 })),
    delay,
  );
}

export function toot(delay = 0) {
  return tones(
    [
      { start: 0, length: 0.18 },
      { start: 0.26, length: 0.5 },
    ].flatMap((blow) => [622, 740, 932].map((from) => ({ ...blow, from, volume: 0.1 }))),
    delay,
  );
}

export function bark(delay = 0) {
  return tones(
    [
      { type: 'sawtooth', from: 520, to: 210, length: 0.13, volume: 0.16 },
      { type: 'square', from: 300, to: 130, length: 0.15, volume: 0.1 },
    ],
    delay,
  );
}

export function roar(length = 1) {
  void whoosh(length);
  return tones([{ type: 'sawtooth', from: 130, to: 60, length, volume: 0.14 }]);
}

export function chop() {
  void snap();
  return tones([{ from: 240, to: 90, length: 0.12, volume: 0.35 }]);
}
