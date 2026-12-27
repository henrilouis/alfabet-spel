<script lang="ts">
  // One favourite, with buttons to hear it, record its name and remove it.
  import { canRecord, speak, startRecording } from '../media/speech.ts';
  import { favourites } from '../rules/store.ts';
  import type { Favourite } from '../rules/types.ts';
  import Icon from './Icon.svelte';
  import Name from './Name.svelte';
  import Picture from './Picture.svelte';

  const { fav, onchanged }: { fav: Favourite; onchanged: () => void } = $props();

  let finish = $state.raw<(() => Promise<string>) | null>(null); // while recording
  let noMicrophone = $state(false);

  // Names are short; stop by itself after 4 seconds. This also stops when the
  // card goes away: a hidden recording would keep the microphone on and silence
  // playback on the iPad.
  $effect(() => {
    if (!finish) return undefined;
    const timer = setTimeout(stop, 4000);
    const recording = finish;
    return () => {
      clearTimeout(timer);
      if (finish === recording) void recording();
    };
  });

  async function record() {
    try {
      finish = await startRecording();
    } catch {
      noMicrophone = true;
    }
  }

  async function stop() {
    const recording = finish;
    finish = null;
    if (!recording) return;
    const audio = await recording();
    await favourites.put({ ...fav, audio });
    onchanged();
    void speak([{ name: { ...fav, audio } }]);
  }

  async function remove() {
    await favourites.remove(fav.id);
    onchanged();
  }
</script>

<div class="fav">
  <Picture item={fav} class="fav-pic" />
  <span class="fav-name"><Name name={fav.name} /></span>
  <div class="fav-audio">
    {#if fav.audio}
      <button class="play-name" aria-label="Afspelen" onclick={() => speak([{ name: fav }])}>
        <Icon name="sound" />
      </button>
    {/if}
    {#if noMicrophone}
      <span class="small">Geen microfoon</span>
    {:else if finish}
      <button class="record recording" onclick={stop}><Icon name="stop" />Stop</button>
    {:else if canRecord()}
      <button class="record" onclick={record}><Icon name="mic" />{fav.audio ? 'Opnieuw' : 'Inspreken'}</button>
    {/if}
  </div>
  <button class="remove" aria-label="{fav.name} verwijderen" onclick={remove}><Icon name="trash" /></button>
</div>
