// Drawing on a canvas with a finger or Apple Pencil, shared by Schrijven and Tekenen.
import type { Point } from '../rules/types.ts';

export function inkLine(ctx: CanvasRenderingContext2D, points: Point[], width: number, color: string, alpha = 1) {
  const [first, ...rest] = points;
  if (!first) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (rest.length) {
    ctx.moveTo(...first);
    for (const p of rest) ctx.lineTo(...p);
    ctx.stroke();
  } else {
    ctx.arc(...first, width / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The pulsing green dot: begin here.
export function startDot(ctx: CanvasRenderingContext2D, [x, y]: Point) {
  ctx.fillStyle = '#7ae582';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, 4.5 + Math.sin(performance.now() / 250) * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// The orange dot that shows how to move. Returns true when it is finished.
export function demoLine(ctx: CanvasRenderingContext2D, points: Point[], t0: number, duration: number): boolean {
  const t = Math.min(1, (performance.now() - t0) / duration);
  if (t < 0) return false;
  const i = Math.floor(t * (points.length - 1));
  inkLine(ctx, points.slice(0, i + 1), 3, '#ff9f43', 0.8);
  inkLine(ctx, points.slice(i, i + 1), 7, '#ff9f43');
  return t >= 1;
}

// A line that was off, fading out. Returns false once it is gone.
export interface FailedLine {
  points: Point[];
  t0: number;
}
export function fadingLine(ctx: CanvasRenderingContext2D, { points, t0 }: FailedLine, width: number): boolean {
  const alpha = 1 - (performance.now() - t0) / 600;
  if (alpha > 0) inkLine(ctx, points, width, '#ff5c5c', alpha);
  return alpha > 0;
}

// Size the canvas on screen and draw in units where the width is 100.
function sizeCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, width: number, ratio: number) {
  const scale = width / 100;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${width * ratio}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(width * ratio * dpr);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
}

interface PenHandlers {
  canDraw: () => boolean;
  onStart: () => void;
  onLine: (points: Point[]) => void;
}

// Follows the finger or pen. `line` is what is being drawn now, or null.
function followPen(canvas: HTMLCanvasElement, { canDraw, onStart, onLine }: PenHandlers) {
  const pen: { line: Point[] | null } = { line: null };
  let penSeen = false;
  // Once a Pencil is used, ignore touches so a resting hand doesn't draw.
  const ignore = (e: PointerEvent) => penSeen && e.pointerType === 'touch';
  const toBox = (e: PointerEvent): Point => {
    const r = canvas.getBoundingClientRect();
    const unit = canvas.clientWidth / 100;
    return [(e.clientX - r.left - canvas.clientLeft) / unit, (e.clientY - r.top - canvas.clientTop) / unit];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true;
    if (ignore(e) || pen.line || !canDraw()) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    onStart();
    pen.line = [toBox(e)];
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pen.line || ignore(e)) return;
    const events = 'getCoalescedEvents' in e ? e.getCoalescedEvents() : [];
    for (const ev of events.length ? events : [e]) pen.line.push(toBox(ev));
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!pen.line || ignore(e)) return;
    const points = pen.line;
    pen.line = null;
    onLine(points);
  });
  canvas.addEventListener('pointercancel', () => {
    pen.line = null;
  });
  return pen;
}

interface Paper extends PenHandlers {
  size: () => { width: number; height: number }; // the room there is on the screen
  ratio: number; // height of the paper for a width of 1
  draw: (ctx: CanvasRenderingContext2D, line: Point[] | null) => void; // `line` is what he is drawing now
}

// Keeps a canvas drawn, in the right size, and follows the pen on it.
// Returns a function that stops it.
export function paper(canvas: HTMLCanvasElement, { size, ratio, draw, ...handlers }: Paper) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  const pen = followPen(canvas, handlers);
  const layout = () => {
    const { width, height } = size();
    sizeCanvas(canvas, ctx, Math.max(200, Math.min(width, height / ratio)), ratio);
    draw(ctx, pen.line);
  };
  let frame = 0;
  const loop = () => {
    draw(ctx, pen.line);
    frame = requestAnimationFrame(loop);
  };
  window.addEventListener('resize', layout);
  layout();
  loop();
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', layout);
  };
}
