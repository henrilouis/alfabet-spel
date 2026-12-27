<script lang="ts" generics="T extends string | number">
  // The buttons to choose an answer from. `onright` hears if it was right at once.
  interface Props {
    options: T[];
    answer: T;
    label?: (option: T) => string;
    onright: (atOnce: boolean) => void;
    onwrong: (option: T, times: number) => void;
  }
  const { options, answer, label = String, onright, onwrong }: Props = $props();

  let wrong = $state.raw<T[]>([]);
  let done = $state(false);

  function choose(option: T) {
    if (option === answer) {
      done = true;
      onright(wrong.length === 0);
    } else {
      wrong = [...wrong, option];
      onwrong(option, wrong.length);
    }
  }
</script>

<div class="choices">
  {#each options as option (option)}
    <button
      class={[
        'choice',
        { number: typeof option === 'number', right: done && option === answer, wrong: wrong.includes(option) },
      ]}
      disabled={done || wrong.includes(option)}
      onclick={() => choose(option)}
    >
      {label(option)}
    </button>
  {/each}
</div>
