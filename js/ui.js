// Small UI helpers shared by the screens.
import { settings } from './store.js';


export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function weightedPick(items, weightOf) {
  const weights = items.map(weightOf);
  let r = Math.random() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c != null) node.append(c.nodeType ? c : document.createTextNode(c));
  }
  return node;
}

export function showLetter(letter) {
  return settings.get().uppercase ? letter.toUpperCase() : letter;
}

export function picture(item, cls = 'picture') {
  if (item.image) return el('img', { class: cls, src: item.image, alt: '' });
  return el('span', { class: `${cls} emoji`, 'aria-hidden': 'true' }, item.emoji);
}

export function backButton(to) {
  return el('button', { class: 'back', 'aria-label': 'Terug', onclick: to }, '⬅');
}

export function screen(...children) {
  document.getElementById('app').replaceChildren(...children);
  window.scrollTo(0, 0);
}

export function celebrate(count = 14) {
  const layer = el('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    const s = el('span', {}, pick(['⭐', '🎉', '✨', '🌟', '🎈']));
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDelay = `${Math.random() * 0.3}s`;
    s.style.fontSize = `${2 + Math.random() * 2}rem`;
    layer.append(s);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1800);
}

