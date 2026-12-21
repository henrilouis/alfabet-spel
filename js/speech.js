// Dutch text-to-speech using the device's built-in voices.
let voice = null;

function pickVoice() {
  const voices = speechSynthesis.getVoices();
  const dutch = voices.filter((v) => v.lang.toLowerCase().startsWith('nl'));
  // Prefer a Netherlands voice over a Flemish one, and a local voice over a network one.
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

export function say(text, { rate = 0.85 } = {}) {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'nl-NL';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = 1.05;
    u.onend = resolve;
    u.onerror = resolve;
    speechSynthesis.speak(u);
    // Some browsers never fire onend; don't hang the game.
    setTimeout(resolve, 6000);
  });
}

export function hasDutchVoice() {
  return !!voice;
}
