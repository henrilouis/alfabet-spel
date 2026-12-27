<script lang="ts">
  // Drawing something step by step: first trace each part over a guide, then,
  // outside a round, draw the whole thing without help.
  import { onMount } from 'svelte';
  import { speak } from '../media/speech.ts';
  import { PRAISE, RETRY } from '../rules/data.ts';
  import { middle, StepCheck, type Drawing, type DrawPart } from '../rules/drawings.ts';
  import { phrases } from '../rules/phrases.ts';
  import { pick } from '../rules/random.ts';
  import { progress } from '../rules/store.ts';
  import type { Point } from '../rules/types.ts';
  import { celebrate } from '../ui/celebrate.ts';
  import Icon from '../ui/Icon.svelte';
  import { demoLine, fadingLine, inkLine, paper, startDot, type FailedLine } from '../ui/ink.ts';
  import { MOVE_TIME, MOVES } from '../ui/moves.ts';
  import PaperControls from '../ui/PaperControls.svelte';
  import { whileShown } from '../ui/shown.ts';
  import Sketch from '../ui/Sketch.svelte';
  import Stars from '../ui/Stars.svelte';

  interface Props {
    drawing: Drawing;
    inRound: boolean; // tracing once is enough
    onright?: () => void;
    onnext: () => void;
  }
  const { drawing, inRound, onright, onnext }: Props = $props();
  const parts = $derived(drawing.steps.flatMap((s) => s.parts));
  const screen = whileShown();

  const INK = '#111111';
  const GUIDE = '#efe9da';
  const PEN = 2.6;

  let canvas: HTMLCanvasElement;
  let phase = $state<'trace' | 'pause' | 'alone' | 'done'>('trace');
  let stars = $state(0);
  let drewAlone = $state(false);
  let step = 0;
  let check: StepCheck | null = null; // of the current step
  let finished = new Set<DrawPart>(); // parts of the steps before it
  let lines = new Map<DrawPart, Point[][]>(); // his own lines, per part
  let ownLines: Point[][] = []; // the drawing without a guide
  let failed: FailedLine | null = null; // a rejected line, fading out
  let demo: number | null = null; // when the dot that shows the way starts
  let moving: number | null = null; // when the finished drawing starts to move

  onMount(() => {
    startTracing();
    return paper(canvas, {
      ratio: 1,
      size: () => ({
        width: Math.min(window.innerWidth - 32, 720),
        height: window.innerHeight - (inRound ? 245 : 210), // the round dots need room too
      }),
      draw,
      canDraw: () => phase === 'trace' || phase === 'alone',
      onStart: () => {
        demo = null;
      },
      onLine: (points) => {
        if (phase === 'trace') traced(points);
        else {
          ownLines.push(points);
          drewAlone = true;
        }
      },
    });
  });

  // ---------- drawing ----------

  function draw(ctx: CanvasRenderingContext2D, line: Point[] | null) {
    ctx.clearRect(0, 0, 100, 100);
    if (phase === 'alone' || phase === 'done') {
      ownLines.forEach((p) => inkLine(ctx, p, PEN, INK));
    } else {
      if (phase === 'trace') drawGuide(ctx);
      ctx.save();
      move(ctx);
      parts.forEach((p) => drawPart(ctx, p));
      ctx.restore();
      if (phase === 'trace') drawHelp(ctx);
    }
    if (failed && !fadingLine(ctx, failed, PEN)) failed = null;
    if (line) inkLine(ctx, line, PEN, INK);
  }

  // The finished drawing does its little move.
  function move(ctx: CanvasRenderingContext2D) {
    if (moving === null) return;
    const t = Math.min(1, (performance.now() - moving) / MOVE_TIME);
    if (t < 1) MOVES[drawing.move](ctx, t);
    else moving = null;
  }

  const todo = () => check?.parts.filter((p) => !p.done).map((p) => p.part) ?? [];
  const isDone = (part: DrawPart) => finished.has(part) || !!check?.parts.some((p) => p.part === part && p.done);

  function drawGuide(ctx: CanvasRenderingContext2D) {
    parts.filter((p) => !isDone(p)).forEach((p) => inkLine(ctx, p.points, p.dot ? 6 : 3, GUIDE));
    todo().forEach((p) => inkLine(ctx, p.points, 9, GUIDE));
  }

  // His own lines with the colour underneath. A shape drawn in one go is
  // coloured in just as he drew it.
  function drawPart(ctx: CanvasRenderingContext2D, part: DrawPart) {
    const own = lines.get(part) ?? [];
    const done = isDone(part);
    if (part.dot) {
      if (done && own[0]) drawDot(ctx, part, middle(own[0]));
      return;
    }
    if (done && part.fill) {
      ctx.fillStyle = part.fill;
      ctx.beginPath();
      const outline = own.length === 1 && own[0] ? own[0] : part.points;
      outline.forEach((p) => ctx.lineTo(...p));
      ctx.fill();
    }
    own.forEach((p) => inkLine(ctx, p, PEN, INK));
  }

  function drawDot(ctx: CanvasRenderingContext2D, { size = PEN, fill }: DrawPart, at: Point) {
    if (fill !== INK) inkLine(ctx, [at], size * 2 + 2.4, INK);
    inkLine(ctx, [at], size * 2, fill ?? INK);
  }

  // Dashes along what to draw now, and the dot that shows where to start.
  function drawHelp(ctx: CanvasRenderingContext2D) {
    const next = check?.next;
    if (!next) return;
    ctx.setLineDash([2, 3]);
    todo()
      .filter((p) => !p.dot)
      .forEach((p) => inkLine(ctx, p.points, 1, INK));
    ctx.setLineDash([]);
    for (const p of todo().filter((q) => q.dot)) {
      inkLine(ctx, p.points, 7, INK);
      inkLine(ctx, p.points, 5, GUIDE);
    }
    const rest = next.part.points.slice(next.from);
    if (rest[0]) startDot(ctx, rest[0]);
    if (demo !== null && (next.part.dot || demoLine(ctx, rest, demo, 500 + rest.length * 14))) demo = null;
  }

  // ---------- tracing ----------

  function startTracing() {
    phase = 'trace';
    stars = 0;
    step = 0;
    finished = new Set();
    lines = new Map();
    moving = null;
    startStep();
    void speak(phrases.drawStart(drawing));
  }

  function startStep() {
    const current = drawing.steps[step];
    check = current ? new StepCheck(current) : null;
    demo = performance.now() + 500;
  }

  function traced(points: Point[]) {
    const part = check?.add(points);
    if (!part) {
      failed = { points, t0: performance.now() };
      demo = performance.now() + 400;
      void speak(Math.random() < 0.5 ? phrases.drawFollow() : [pick(RETRY)]);
      return;
    }
    lines.set(part, [...(lines.get(part) ?? []), points]);
    if (!check?.done) return;
    check.parts.forEach((p) => finished.add(p.part));
    step++;
    const next = drawing.steps[step];
    startStep();
    if (next) void speak(phrases.drawStep(next));
    else tracingDone();
  }

  function tracingDone() {
    phase = 'pause';
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    moving = still ? null : performance.now() + 250;
    progress.record(`teken:${drawing.id}`, true);
    if (inRound) {
      stars = 2;
      onright?.();
      void speak(phrases.drawDone(pick(PRAISE), drawing));
      screen.later(2800, onnext);
    } else {
      stars = 1;
      celebrate(10);
      void speak(phrases.drawAlone(pick(PRAISE)));
      screen.later(2400, () => {
        if (phase === 'pause') startAlone(); // or he started again in the meantime
      });
    }
  }

  // ---------- without a guide ----------

  // Nothing is checked: it is his own drawing.
  function startAlone() {
    phase = 'alone';
    stars = 1;
    ownLines = [];
    drewAlone = false;
  }

  function finishAlone() {
    phase = 'done';
    stars = 2;
    celebrate(30);
    void speak(phrases.drawDone(pick(PRAISE), drawing));
  }

  function restart() {
    if (inRound && phase === 'pause') return; // the next question is coming
    if (phase === 'alone' || phase === 'done') startAlone();
    else startTracing();
  }

  function ask() {
    const current = drawing.steps[step];
    if (phase === 'trace') void speak(step > 0 && current ? phrases.drawStep(current) : phrases.drawStart(drawing));
    else void speak(phrases.drawStart(drawing).slice(0, 1));
  }
</script>

<Stars count={stars} />
<div class="draw-board">
  <canvas bind:this={canvas} class="write-canvas" aria-label="Teken {drawing.name}"></canvas>
  {#if phase === 'alone' || phase === 'done'}
    <div class="draw-example"><Sketch {drawing} /></div>
  {/if}
</div>
<PaperControls onrestart={restart} onask={ask}>
  {#if phase === 'alone' && drewAlone}
    <button class="pill next" onclick={finishAlone}>Klaar<Icon name="next" /></button>
  {:else if phase === 'done'}
    <button class="pill next" onclick={onnext}>Volgende<Icon name="next" /></button>
  {/if}
</PaperControls>
