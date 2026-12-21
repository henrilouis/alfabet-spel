// Speech: plays pre-made recordings (audio/index.json) where they exist,
// recordings parents made for favourites, and falls back to the device's
// Dutch voice for anything else.
const Ctx = window.AudioContext || window.webkitAudioContext;
const ctx = Ctx ? new Ctx() : null;
const buffers = new Map();
let index = null;
let indexLoad = null;
let current = null; // currently playing source
let token = 0; // bumps on every new speak() so older sequences stop

// iPad only allows audio after a touch: wake the audio engine on the first one.
function unlock() {
  if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume();
  const b = ctx.createBuffer(1, 1, 22050);
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.connect(ctx.destination);
  s.start(0);
}
document.addEventListener('pointerdown', unlock, { capture: true });
document.addEventListener('touchend', unlock, { capture: true });

function loadIndex() {
  indexLoad ??= fetch('audio/index.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((i) => { index = i; });
  return indexLoad;
}
loadIndex();

async function buffer(url) {
  if (!buffers.has(url)) {
    buffers.set(url, fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
      .catch(() => null));
  }
  return buffers.get(url);
}

function playBuffer(buf) {
  return new Promise((resolve) => {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.onended = resolve;
    current = src;
    src.start(0);
  });
}

function stop() {
  token++;
  try { current?.stop(); } catch { /* already stopped */ }
  current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// parts: strings, or { name: item } for an item's name.
export async function speak(parts) {
  stop();
  const my = token;
  await loadIndex();
  // Fetch everything first so the parts play without gaps.
  const urls = parts.map((p) => urlFor(p));
  const bufs = await Promise.all(urls.map((u) => (u && ctx ? buffer(u) : null)));
  for (let i = 0; i < parts.length; i++) {
    if (my !== token) return;
    if (bufs[i]) await playBuffer(bufs[i]);
    else await tts(typeof parts[i] === 'string' ? parts[i] : parts[i].name.name);
  }
}

function urlFor(part) {
  if (typeof part === 'string') return index?.[part] ? `audio/${index[part]}` : null;
  return part.name.audio || null; // a parent's recording of the name
}

// Preload clips so the first question doesn't wait on the network.
export async function preload(parts) {
  await loadIndex();
  if (!ctx) return;
  parts.map(urlFor).filter(Boolean).forEach(buffer);
}

// ---------- device voice fallback ----------

let voice = null;

function pickVoice() {
  const dutch = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('nl'));
  dutch.sort((a, b) => score(b) - score(a));
  voice = dutch[0] || null;
}

function score(v) {
  let s = 0;
  if (v.lang.toLowerCase() === 'nl-nl') s += 2;
  if (v.localService) s += 1;
  // On iPad, downloaded "Verbeterd"/"Premium" voices sound far better than the default.
  const id = `${v.name} ${v.voiceURI}`;
  if (/premium/i.test(id)) s += 4;
  else if (/enhanced|verbeterd|siri|neural|natural|online/i.test(id)) s += 3;
  return s;
}

if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

function tts(text) {
  if (!('speechSynthesis' in window) || !text) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'nl-NL';
    if (voice) u.voice = voice;
    u.rate = 0.85;
    u.onend = resolve;
    u.onerror = resolve;
    speechSynthesis.speak(u);
    // Some browsers never fire onend; don't hang the game.
    setTimeout(resolve, 5000);
  });
}

// ---------- recording a name ----------

export function canRecord() {
  return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

// Returns a function that stops the recording and resolves to a data URL.
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.start();
  return () => new Promise((resolve) => {
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/mp4' });
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    };
    rec.stop();
  });
}
