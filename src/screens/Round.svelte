<script lang="ts">
  // A round of questions with a star at the end. Every correct answer adds bricks
  // to a build, which comes alive when the round is done.
  import { onDestroy, onMount } from 'svelte';
  import { Build } from '../bricks/build.ts';
  import { speak } from '../media/speech.ts';
  import Count from '../questions/Count.svelte';
  import Draw from '../questions/Draw.svelte';
  import Letter from '../questions/Letter.svelte';
  import Sum from '../questions/Sum.svelte';
  import Word from '../questions/Word.svelte';
  import Write from '../questions/Write.svelte';
  import { phrases } from '../rules/phrases.ts';
  import type { Kind } from '../rules/plan.ts';
  import type { Question, Step } from '../rules/rounds.ts';
  import { progress } from '../rules/store.ts';
  import BackButton from '../ui/BackButton.svelte';
  import { celebrate } from '../ui/celebrate.ts';
  import Dots from '../ui/Dots.svelte';
  import Icon from '../ui/Icon.svelte';
  import { whileShown } from '../ui/shown.ts';
  import { openKeyboard, stopTyping } from '../ui/typing.ts';

  interface Props {
    make: () => Step[] | Promise<Step[]>;
    onback: () => void;
    onhome: () => void;
  }
  const { make, onback, onhome }: Props = $props();
  const screen = whileShown();

  let steps = $state.raw<Step[]>([]);
  let n = $state(0); // the current question, from 1
  let question = $state.raw<Question | null>(null);
  let build = $state.raw<Build | null>(null);
  let finished = $state(false);

  const LAYOUT: Record<Kind, string> = {
    letter: 'question',
    count: 'question number-question',
    sum: 'question number-question',
    word: 'spell-screen',
    write: 'write-screen',
    draw: 'write-screen',
  };

  onMount(start);
  onDestroy(stopTyping);

  async function start() {
    const made = await make();
    if (!screen.shown) return;
    steps = made;
    n = 0;
    build = Build.start(made.length);
    finished = false;
    next();
  }

  function next() {
    const step = steps[n];
    if (step?.kind !== 'word') stopTyping();
    question = step?.ask() ?? null;
    if (step) n++;
    else finish();
    window.scrollTo(0, 0);
  }

  function right() {
    // This is still inside his tap, which the iPad needs to open the keyboard.
    if (steps[n]?.kind === 'word') openKeyboard();
    if (build) build.step();
    else celebrate();
  }

  function finish() {
    finished = true;
    progress.addStar();
    void speak(phrases.roundDone());
    if (!build) celebrate(30);
  }

  function again() {
    if (steps[0]?.kind === 'word') openKeyboard();
    void start();
  }
</script>

{#if finished}
  <main class="done-screen">
    {#if build}
      <div class="finale" aria-hidden="true" {@attach (stage) => build?.finale(stage)}></div>
    {:else}
      <div class="big-star">⭐</div>
    {/if}
    <h2>Hoera!</h2>
    <p class="stars">⭐ {progress.stars()}</p>
    <div class="home-buttons">
      <button class="big play" onclick={again}><Icon name="replay" /><span>Nog een keer</span></button>
      <button class="big letters" onclick={onhome}><Icon name="home" /><span>Klaar</span></button>
    </div>
  </main>
{:else if question}
  <main class={LAYOUT[question.kind]} {@attach (main) => build?.mount(main)}>
    <BackButton onclick={onback} />
    <Dots {n} total={steps.length} />
    {#key question}
      {#if question.kind === 'letter'}
        <Letter {question} onright={right} onnext={next} />
      {:else if question.kind === 'count'}
        <Count {question} onright={right} onnext={next} />
      {:else if question.kind === 'sum'}
        <Sum {question} onright={right} onnext={next} />
      {:else if question.kind === 'word'}
        <Word {question} onright={right} onnext={next} />
      {:else if question.kind === 'write'}
        <Write char={question.char} inRound onright={right} onnext={next} />
      {:else}
        <Draw drawing={question.drawing} inRound onright={right} onnext={next} />
      {/if}
    {/key}
  </main>
{/if}
