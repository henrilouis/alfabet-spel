// Little bricks flying out from the middle of the screen, over whatever is there.
import { COLORS } from '../rules/models.ts';
import { pick } from '../rules/random.ts';

const BRIGHT = Object.values(COLORS).filter((c) => c !== COLORS['K']);

export function celebrate(count = 14) {
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  burst(layer, 50, 42, count);
  setTimeout(() => layer.remove(), 1800);
}

// Little bricks flying out from a point (percent of the container).
function burst(container: HTMLElement, xPct: number, yPct: number, count: number) {
  for (let i = 0; i < count; i++) {
    const b = document.createElement('span');
    b.className = 'mini-brick';
    b.style.left = `${xPct}%`;
    b.style.top = `${yPct}%`;
    b.style.background = pick(BRIGHT);
    container.append(b);
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 140;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const rot = (Math.random() - 0.5) * 720;
    b.animate(
      [
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx * 0.7}px, ${dy * 0.7}px) rotate(${rot * 0.6}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy + 160}px) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' },
    );
    setTimeout(() => b.remove(), 1700);
  }
}
