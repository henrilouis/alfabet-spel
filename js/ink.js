// Drawing on a canvas with a finger or Apple Pencil, shared by Schrijven and Tekenen.

export function inkLine(ctx, points, width, color, alpha = 1) {
  if (!points.length) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (points.length === 1) {
    ctx.arc(points[0][0], points[0][1], width / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) ctx.lineTo(...p);
    ctx.stroke();
  }
  ctx.restore();
}

// The pulsing green dot: begin here.
export function startDot(ctx, [x, y]) {
  ctx.fillStyle = '#7ae582';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, 4.5 + Math.sin(performance.now() / 250) * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// The orange dot that shows how to move. Returns true when it is finished.
export function demoLine(ctx, points, t0, duration) {
  const t = Math.min(1, (performance.now() - t0) / duration);
  if (t < 0) return false;
  const i = Math.floor(t * (points.length - 1));
  inkLine(ctx, points.slice(0, i + 1), 3, '#ff9f43', 0.8);
  inkLine(ctx, [points[i]], 7, '#ff9f43');
  return t >= 1;
}

// Size the canvas on screen and draw in units where the width is 100.
export function sizeCanvas(canvas, ctx, width, ratio) {
  const scale = width / 100;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${width * ratio}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(width * ratio * dpr);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
}

// Follows the finger or pen. `line` is what is being drawn now, or null.
export function followPen(canvas, { canDraw, onStart, onLine }) {
  const pen = { line: null };
  let penSeen = false;
  // Once a Pencil is used, ignore touches so a resting hand doesn't draw.
  const ignore = (e) => penSeen && e.pointerType === 'touch';
  const toBox = (e) => {
    const r = canvas.getBoundingClientRect();
    const unit = canvas.clientWidth / 100;
    return [(e.clientX - r.left - canvas.clientLeft) / unit, (e.clientY - r.top - canvas.clientTop) / unit];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true;
    if (ignore(e) || pen.line || !canDraw()) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    onStart?.();
    pen.line = [toBox(e)];
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pen.line || ignore(e)) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events.length ? events : [e]) pen.line.push(toBox(ev));
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!pen.line || ignore(e)) return;
    const points = pen.line;
    pen.line = null;
    onLine(points);
  });
  canvas.addEventListener('pointercancel', () => { pen.line = null; });
  return pen;
}
