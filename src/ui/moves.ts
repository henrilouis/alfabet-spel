// What a finished drawing does. t runs from 0 to 1; the canvas is 100 x 100.
import type { Move } from '../rules/drawings.ts';

type Context = CanvasRenderingContext2D;

export const MOVE_TIME = 1700; // ms

const swing = (t: number, times: number) => Math.sin(t * Math.PI * 2 * times) * (1 - t);
// Leaves on one side and comes back in from the other.
const through = (t: number) => (t < 0.5 ? 480 * t * t : -120 * (2 - 2 * t) ** 2);
const turn = (ctx: Context, x: number, y: number, angle: number) => {
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(-x, -y);
};

export const MOVES: Record<Move, (ctx: Context, t: number) => void> = {
  drive: (ctx, t) => ctx.translate(through(t), 0),
  swim: (ctx, t) => ctx.translate(-through(t), Math.sin(t * 25) * 3),
  fly: (ctx, t) => ctx.translate(through(t), -Math.abs(through(t)) * 0.4),
  launch: (ctx, t) => ctx.translate(0, -through(t)),
  hop: (ctx, t) => ctx.translate(0, -Math.abs(swing(t, 1.5)) * 16),
  rock: (ctx, t) => turn(ctx, 50, 92, swing(t, 2) * 0.16),
  sail: (ctx, t) => turn(ctx, 50, 85, swing(t, 2) * 0.2),
};
