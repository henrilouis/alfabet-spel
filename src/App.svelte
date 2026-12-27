<script lang="ts">
  // Which screen is showing.
  import { drawRound, mixedRound, sumRound, wordRound, writeRound, type Step } from './rules/rounds.ts';
  import DrawScreen from './screens/Draw.svelte';
  import Home from './screens/Home.svelte';
  import Letters from './screens/Letters.svelte';
  import Parents from './screens/Parents.svelte';
  import Round from './screens/Round.svelte';
  import WriteScreen from './screens/Write.svelte';
  import { openKeyboard } from './ui/typing.ts';

  type Screen =
    | { name: 'home' }
    | { name: 'letters' }
    | { name: 'write' }
    | { name: 'draw' }
    | { name: 'parents' }
    | { name: 'round'; make: () => Step[] | Promise<Step[]>; from: 'home' | 'write' | 'draw' };

  let screen = $state.raw<Screen>({ name: 'home' });

  const show = (next: Screen) => {
    screen = next;
    window.scrollTo(0, 0);
  };
  const home = () => show({ name: 'home' });
</script>

{#if screen.name === 'home'}
  <Home
    onplay={() => show({ name: 'round', make: mixedRound, from: 'home' })}
    onletters={() => show({ name: 'letters' })}
    onwrite={() => show({ name: 'write' })}
    ondraw={() => show({ name: 'draw' })}
    onwords={() => {
      openKeyboard();
      show({ name: 'round', make: wordRound, from: 'home' });
    }}
    onsums={() => show({ name: 'round', make: sumRound, from: 'home' })}
    onparents={() => show({ name: 'parents' })}
  />
{:else if screen.name === 'letters'}
  <Letters onback={home} />
{:else if screen.name === 'write'}
  <WriteScreen onback={home} onround={(set) => show({ name: 'round', make: () => writeRound(set), from: 'write' })} />
{:else if screen.name === 'draw'}
  <DrawScreen onback={home} onround={() => show({ name: 'round', make: drawRound, from: 'draw' })} />
{:else if screen.name === 'parents'}
  <Parents onback={home} />
{:else if screen.name === 'round'}
  {const { make, from } = $derived(screen)}
  <Round {make} onback={() => show({ name: from })} onhome={home} />
{/if}
