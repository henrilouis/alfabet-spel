import { snap } from '../media/sfx.ts';
import { MODELS } from '../rules/models.ts';
import type { ModelDef } from '../rules/models.ts';
import { FINALES, smooth, TAU } from './finales.ts';
import { Model, viewer, REDUCED_MOTION } from './viewer.ts';
import type { Brick, Spray, Viewer } from './viewer.ts';

function nextModel(): ModelDef {
  const i = Number(localStorage.getItem('alfabet-spel:bouw') ?? 0);
  localStorage.setItem('alfabet-spel:bouw', String((i + 1) % MODELS.length));
  return MODELS[i % MODELS.length]!;
}

const POP: Keyframe[] = [
  { transform: 'scale(1)', easing: 'ease-out' },
  { transform: 'scale(1.35) rotate(-3deg)', easing: 'ease-out', offset: 0.25 },
  { transform: 'scale(1.25) rotate(2deg)', easing: 'ease-out', offset: 0.6 },
  { transform: 'scale(1)' },
];
const DROP = 0.5;

export class Build {
  static start(steps: number): Build | null {
    const show = viewer();
    return show && new Build(show, steps);
  }

  readonly panel = document.createElement('div');
  private readonly model = new Model(nextModel());
  private readonly show: Viewer;
  private readonly steps: number;
  private done = 0;
  private falling: { brick: Brick; wait: number }[] = [];
  private turned = 1;

  constructor(show: Viewer, steps: number) {
    this.show = show;
    this.steps = steps;
    this.model.bricks.forEach((b) => this.model.setBrick(b, { ghost: true }));
    this.panel.className = 'build-panel';
    this.panel.setAttribute('aria-hidden', 'true');
    show.show({ host: this.panel, model: this.model, full: false, update: (dt) => this.update(dt) });
  }

  mount(screen: HTMLElement) {
    screen.append(this.panel);
    this.show.wake();
  }

  step() {
    if (this.done >= this.steps) return;
    const { bricks } = this.model;
    const from = Math.round((this.done / this.steps) * bricks.length);
    this.done++;
    const to = Math.round((this.done / this.steps) * bricks.length);
    if (!REDUCED_MOTION.matches) this.panel.animate(POP, 900);
    const gap = Math.min(0.07, 0.5 / (to - from));
    bricks.slice(from, to).forEach((brick, i) => {
      if (REDUCED_MOTION.matches) this.model.setBrick(brick);
      else this.falling.push({ brick, wait: i * gap });
    });
    const clicks = Math.min(8, to - from);
    for (let i = 0; i < clicks; i++) void snap(0.28 + (i * (to - from) * gap) / clicks);
    this.turned = REDUCED_MOTION.matches ? 1 : 0;
    this.show.wake();
  }

  private update(dt: number): boolean {
    this.falling = this.falling.filter((f) => {
      f.wait -= dt;
      if (f.wait > 0) return true;
      const u = Math.min(1, -f.wait / DROP);
      this.model.setBrick(f.brick, { drop: 9 * (1 - u) ** 2 * (1 - u * 1.6) });
      return u < 1;
    });
    this.turned = Math.min(1, this.turned + dt / 1.6);
    this.show.table.rotation.y = this.model.def.yaw + smooth(this.turned) * TAU;
    return this.falling.length > 0 || this.turned < 1;
  }

  finale(stage: HTMLElement) {
    const { model, show } = this;
    model.bricks.forEach((b) => model.setBrick(b));
    const act = FINALES[model.def.finale];
    const cues = [...act.cues];
    const streams: { left: number; every: number; wait: number; spray: Spray }[] = [];
    const stream = (seconds: number, every: number, spray: Spray) => {
      streams.push({ left: seconds, every, wait: 0, spray });
    };
    const hand = turnByHand(stage, show, () => t >= (act.away ?? 0));
    let t = 0;
    show.show({
      host: stage,
      model,
      full: true,
      update(dt) {
        t += dt;
        while (cues[0] && cues[0][0] <= t) cues.shift()![1]({ show, model, stream });
        if (!REDUCED_MOTION.matches) {
          model.rest();
          act.move(t, model, show);
          for (const s of streams) {
            s.left -= dt;
            for (s.wait -= dt; s.left > 0 && s.wait <= 0; s.wait += s.every) show.spray(s.spray);
          }
        }
        hand(dt, t > act.length && !REDUCED_MOTION.matches);
        return true;
      },
    });
  }
}

function turnByHand(stage: HTMLElement, show: Viewer, ready: () => boolean) {
  let speed = 0;
  let held: { id: number; x: number; y: number; moved: number } | null = null;
  stage.addEventListener('pointerdown', (e) => {
    if (held || !ready()) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    speed = 0;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (held?.id !== e.pointerId) return;
    const dx = (e.clientX - held.x) * 0.011;
    show.table.rotation.y += dx;
    show.pitch = Math.min(1.2, Math.max(0.02, show.pitch + (e.clientY - held.y) * 0.006));
    held.x = e.clientX;
    held.y = e.clientY;
    held.moved += dx;
  });
  const letGo = (e: PointerEvent) => {
    if (held?.id === e.pointerId) held = null;
  };
  stage.addEventListener('pointerup', letGo);
  stage.addEventListener('pointercancel', letGo);

  return (dt: number, idle: boolean) => {
    if (held) {
      if (dt) speed = speed * 0.7 + (held.moved / dt) * 0.3;
      held.moved = 0;
      return;
    }
    speed += ((idle ? 0.45 : 0) - speed) * Math.min(1, dt * 1.8);
    show.table.rotation.y += speed * dt;
  };
}
