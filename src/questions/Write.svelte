<script lang="ts">
  // Writing a character with a finger or Apple Pencil: first trace over a guide,
  // then, outside a round, write it without help. Each stroke is checked for its
  // start point, direction and shape.
  import { onMount } from 'svelte';
  import { speak } from '../media/speech.ts';
  import { PRAISE, RETRY } from '../rules/data.ts';
  import { phrases } from '../rules/phrases.ts';
  import { pick } from '../rules/random.ts';
  import { progress } from '../rules/store.ts';
  import { checkMultiStroke, checkStroke, strokesFor, type Stroke } from '../rules/strokes.ts';
  import type { Point } from '../rules/types.ts';
  import { celebrate } from '../ui/celebrate.ts';
  import Icon from '../ui/Icon.svelte';
  import { demoLine, fadingLine, inkLine, paper, startDot, type FailedLine } from '../ui/ink.ts';
  import PaperControls from '../ui/PaperControls.svelte';
  import { whileShown } from '../ui/shown.ts';
  import Stars from '../ui/Stars.svelte';

  interface Props {
    char: string;
    inRound: boolean; // tracing once is enough
    onright?: () => void;
    onnext: () => void;
  }
  const { char, inRound, onright, onnext }: Props = $props();
  const strokes = $derived(strokesFor(char));
  const screen = whileShown();

  const INK = ['#ff4f9a', '#2fa8ef', '#2fbf55', '#8f6bff', '#ff8a00'];
  const colour = (i: number) => INK[i % INK.length] ?? '#111111';

  let canvas: HTMLCanvasElement;
  let phase = $state<'trace' | 'pause' | 'memory' | 'done'>('trace');
  let stars = $state(0);
  let idx = 0;
  let doneInk: Point[][] = []; // his own accepted strokes
  let failed: FailedLine | null = null; // a rejected stroke, fading out
  let demo: number | null = null; // when the dot that shows the way starts
  let fails = 0;

  onMount(() => {
    restart();
    return paper(canvas, {
      ratio: 1.2,
      size: () => ({
        width: Math.min(window.innerWidth - 32, 640),
        height: window.innerHeight - (inRound ? 245 : 200), // the round dots need room too
      }),
      draw,
      canDraw: () => phase === 'trace' || phase === 'memory',
      onStart: () => {
        demo = null;
      },
      onLine: check,
    });
  });

  // ---------- drawing ----------

  function draw(ctx: CanvasRenderingContext2D, line: Point[] | null) {
    ctx.clearRect(0, 0, 100, 120);
    drawNotebookLines(ctx);

    if (phase === 'trace') strokes.forEach((s) => inkLine(ctx, s.points, 15, '#efe9da'));
    const current = strokes[idx];
    const helped = phase === 'trace' || (phase === 'memory' && fails >= 2);
    if (helped && current) inkLine(ctx, current.points, 15, '#efe9da');
    doneInk.forEach((p, i) => inkLine(ctx, p, 6, colour(i)));
    if (helped && current) drawGuide(ctx, current);
    if (current) drawDemo(ctx, current);
    if (failed && !fadingLine(ctx, failed, 6)) failed = null;
    if (line) inkLine(ctx, line, 6, colour(doneInk.length));
  }

  function drawDemo(ctx: CanvasRenderingContext2D, { points, dot }: Stroke) {
    if (demo !== null && demoLine(ctx, points, demo, dot ? 400 : 1400)) demo = null;
  }

  // Dashes and an arrow along the stroke to write now, and where it starts.
  function drawGuide(ctx: CanvasRenderingContext2D, { points, dot }: Stroke) {
    if (!dot) {
      ctx.setLineDash([2, 3]);
      inkLine(ctx, points, 1.2, '#111111');
      ctx.setLineDash([]);
      drawArrow(ctx, points);
    }
    if (points[0]) startDot(ctx, points[0]);
  }

  // Top, middle (x-height) and baseline.
  function drawNotebookLines(ctx: CanvasRenderingContext2D) {
    for (const y of [10, 40, 90]) {
      ctx.strokeStyle = y === 90 ? '#9cc6ea' : '#dbe9f6';
      ctx.lineWidth = y === 90 ? 0.8 : 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(100, y);
      ctx.stroke();
    }
  }

  // A small arrow a little way along the stroke, pointing the way to go.
  function drawArrow(ctx: CanvasRenderingContext2D, points: Point[]) {
    const [from, to] = [points[4], points[7]];
    if (!from || !to) return;
    ctx.save();
    ctx.translate(...to);
    ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]));
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-3, -3.5);
    ctx.lineTo(-3, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------- checking ----------

  function check(points: Point[]) {
    const current = strokes[idx];
    if (!current) return;
    // The whole letter (or several strokes) in one go counts too.
    const many = checkMultiStroke(strokes, idx, points);
    if (many) strokeRight(points, many);
    else if (checkStroke(current, points)) strokeRight(points, 1);
    else strokeWrong(points, current.points);
  }

  function strokeRight(points: Point[], count: number) {
    doneInk.push(points);
    idx += count;
    fails = 0;
    if (idx < strokes.length) {
      if (phase === 'trace') demo = performance.now() + 300;
    } else if (inRound) {
      finish();
      onright?.();
      screen.later(2200, onnext);
    } else if (phase === 'trace') {
      stars = 1;
      celebrate(10);
      void speak(phrases.writeMemory(pick(PRAISE)));
      phase = 'pause';
      screen.later(1600, startMemory);
    } else {
      finish();
      celebrate(30);
    }
  }

  function finish() {
    phase = 'done';
    stars = 2;
    progress.record(`schrijf:${char}`, true);
    void speak(phrases.writeDone(pick(PRAISE), char));
  }

  function strokeWrong(points: Point[], guide: Point[]) {
    fails++;
    failed = { points, t0: performance.now() };
    const [start, drawn] = [guide[0], points[0]];
    const startedWrong = !!start && !!drawn && Math.hypot(drawn[0] - start[0], drawn[1] - start[1]) > 20;
    const help = phase === 'trace' || fails >= 2;
    void speak(startedWrong && help ? phrases.writeRetry() : [pick(RETRY)]);
    if (help) demo = performance.now() + 400;
  }

  function startMemory() {
    if (phase !== 'pause') return; // he started again in the meantime
    phase = 'memory';
    idx = 0;
    doneInk = [];
  }

  const ask = () => speak(phrases.writeStart(char));

  function restart() {
    if (inRound && phase === 'done') return; // the next question is coming
    phase = 'trace';
    stars = 0;
    idx = 0;
    doneInk = [];
    fails = 0;
    demo = performance.now() + 600;
    void ask();
  }
</script>

<Stars count={stars} />
<canvas bind:this={canvas} class="write-canvas" aria-label="Schrijf de {char}"></canvas>
<PaperControls onrestart={restart} onask={ask}>
  {#if phase === 'done' && !inRound}
    <button class="pill next" onclick={onnext}>Volgende<Icon name="next" /></button>
  {/if}
</PaperControls>
