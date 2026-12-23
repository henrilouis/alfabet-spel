// Little synthesised sound effects (no files needed).
import { audioContext, ensureRunning } from './speech.js';

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

// The "klik" of a brick snapping on.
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
  // a tiny low "thock" under it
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

// Rising rumble for a rocket launch or a car speeding off.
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

// A short happy "ta-da".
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

// Firework pop.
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
