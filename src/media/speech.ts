import type { Part } from '../rules/types.ts';

declare global {
  interface Navigator {
    audioSession?: { type: string };
  }
}

const newContext = () => ('AudioContext' in window ? new AudioContext() : null);
let ctx = newContext();
const buffers = new Map<string, Promise<AudioBuffer | null>>();

export const audioContext = () => ctx;
let index: Record<string, string> = {};
let indexLoad: Promise<void> | null = null;
const playing = new Map<AudioBufferSourceNode, () => void>();
const speaking = new Set<SpeechSynthesisUtterance>();
const LONGEST_SENTENCE_MS = 5000;
let token = 0;

function setSession(type: string) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type;
  } catch (err) {
    console.warn(`Could not switch the sound to ${type}`, err);
  }
}
setSession('playback');

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export async function ensureRunning() {
  if (!ctx || ctx.state === 'running') return;
  try {
    await Promise.race([ctx.resume(), wait(600)]);
  } catch (err) {
    console.warn('The audio engine did not start', err);
  }
}

function unlock() {
  if (!ctx) return;
  if (ctx.state !== 'running') void ctx.resume();
  const b = ctx.createBuffer(1, 1, 22050);
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.connect(ctx.destination);
  s.start(0);
}
document.addEventListener('pointerdown', unlock, { capture: true });
document.addEventListener('touchend', unlock, { capture: true });

function replaceFrozenContext() {
  if (document.visibilityState !== 'visible') return;
  stop();
  void ctx?.close();
  ctx = newContext();
}
document.addEventListener('visibilitychange', replaceFrozenContext);

function loadIndex(): Promise<void> {
  indexLoad ??= fetchIndex();
  return indexLoad;
}
async function fetchIndex() {
  try {
    const r = await fetch('audio/index.json');
    if (!r.ok) throw new Error(`audio/index.json answered ${r.status}`);
    index = (await r.json()) as Record<string, string>;
  } catch (err) {
    indexLoad = null;
    console.warn('No recordings yet, trying again at the next sentence', err);
  }
}
void loadIndex();

function buffer(url: string, context: AudioContext): Promise<AudioBuffer | null> {
  const known = buffers.get(url);
  if (known) return known;
  const loading = fetch(url)
    .then((r) => r.arrayBuffer())
    .then((data) => context.decodeAudioData(data))
    .catch(() => {
      buffers.delete(url);
      return null;
    });
  buffers.set(url, loading);
  return loading;
}

const fetchAll = (urls: (string | null)[]) =>
  Promise.all(urls.map((u) => (u && ctx ? buffer(u, ctx) : Promise.resolve(null))));

let element: HTMLAudioElement | null = null;
function playElement(url: string) {
  return new Promise<void>((resolve) => {
    element?.pause();
    element = new Audio(url);
    element.onended = () => resolve();
    element.onerror = () => resolve();
    element.play().catch(() => resolve());
    setTimeout(resolve, 8000);
  });
}

function playBuffer(buf: AudioBuffer, context: AudioContext, at = 0) {
  return new Promise<void>((resolve) => {
    const src = context.createBufferSource();
    src.buffer = buf;
    src.connect(context.destination);
    src.onended = () => {
      playing.delete(src);
      resolve();
    };
    playing.set(src, resolve);
    src.start(at);
  });
}

function stop() {
  token++;
  for (const [src, ended] of playing) {
    src.stop();
    ended();
  }
  playing.clear();
  element?.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

export async function speak(parts: Part[]): Promise<boolean> {
  stop();
  const my = token;
  await loadIndex();
  const urls = parts.map((p) => urlFor(p));
  const [bufs] = await Promise.all([fetchAll(urls), ensureRunning()]);
  for (const [i, part] of parts.entries()) {
    if (my !== token) return false;
    const buf = bufs[i];
    const url = urls[i];
    if (buf && ctx?.state === 'running') await playBuffer(buf, ctx);
    else if (url) await playElement(url);
    else await tts(typeof part === 'string' ? part : part.name.name);
  }
  return my === token;
}

const COUNT_BEAT = 0.8;

function wordOnset(buf: AudioBuffer): number {
  const data = buf.getChannelData(0);
  const step = Math.round(buf.sampleRate / 100);
  const levels: number[] = [];
  for (let i = 0; i < data.length; i += step) {
    let sum = 0;
    for (let j = i; j < Math.min(i + step, data.length); j++) sum += data[j]! ** 2;
    levels.push(sum);
  }
  const loud = Math.max(...levels) / 4;
  return (
    Math.max(
      0,
      levels.findIndex((l) => l >= loud),
    ) / 100
  );
}

export async function countTo(words: string[], onWord: (i: number) => void): Promise<boolean> {
  stop();
  const my = token;
  await loadIndex();
  const urls = words.map(urlFor);
  const [loaded] = await Promise.all([fetchAll(urls), ensureRunning()]);
  if (my !== token) return false;
  const bufs = loaded.filter((b) => b !== null);
  const context = ctx;
  if (context?.state !== 'running' || bufs.length < words.length) {
    for (const [i, word] of words.entries()) {
      onWord(i);
      if (!(await speak([word]))) return false;
    }
    return true;
  }
  const onsets = bufs.map(wordOnset);
  const first = context.currentTime + 0.05 + Math.max(0, ...onsets.map((o, i) => o - i * COUNT_BEAT));
  const ended = bufs.map((buf, i) => playBuffer(buf, context, first + i * COUNT_BEAT - onsets[i]!));
  for (let i = 0; i < words.length; i++) {
    const at = first + i * COUNT_BEAT;
    while (my === token && context.currentTime < at) {
      await wait(Math.max(10, (at - context.currentTime) * 1000));
    }
    if (my !== token) return false;
    onWord(i);
  }
  await ended.at(-1);
  return my === token;
}

function urlFor(part: Part): string | null {
  if (typeof part === 'string') return index[part] ? `audio/${index[part]}` : null;
  return part.name.audio ?? null;
}

export async function preload(parts: Part[]) {
  await loadIndex();
  await fetchAll(parts.map(urlFor));
}

let voice: SpeechSynthesisVoice | null = null;

function pickVoice() {
  const dutch = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('nl'));
  dutch.sort((a, b) => score(b) - score(a));
  voice = dutch[0] ?? null;
}

function score(v: SpeechSynthesisVoice): number {
  let s = 0;
  if (v.lang.toLowerCase() === 'nl-nl') s += 2;
  if (v.localService) s += 1;
  const id = `${v.name} ${v.voiceURI}`;
  if (/premium/i.test(id)) s += 4;
  else if (/enhanced|verbeterd|siri|neural|natural|online/i.test(id)) s += 3;
  return s;
}

if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener('voiceschanged', pickVoice);
}

function tts(text: string): Promise<void> {
  if (!('speechSynthesis' in window) || !text) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'nl-NL';
    if (voice) u.voice = voice;
    u.rate = 0.85;
    const finish = () => {
      speaking.delete(u);
      resolve();
    };
    u.onend = finish;
    u.onerror = finish;
    speaking.add(u);
    speechSynthesis.speak(u);
    setTimeout(finish, LONGEST_SENTENCE_MS);
  });
}

export function canRecord() {
  return 'mediaDevices' in navigator && 'MediaRecorder' in window;
}

export async function startRecording(): Promise<() => Promise<string>> {
  setSession('play-and-record');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    setSession('playback');
    throw err;
  }
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const audio = new Promise<string>((resolve) => {
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setSession('playback');
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/mp4' });
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    };
  });
  rec.start();
  return () => {
    if (rec.state !== 'inactive') rec.stop();
    return audio;
  };
}
