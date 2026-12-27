<script lang="ts">
  // Add a favourite, with a photo or an emoji.
  import { firstLetter } from '../rules/data.ts';
  import { favourites, resizeImage } from '../rules/store.ts';
  import Icon from './Icon.svelte';

  const { onadded }: { onadded: () => void } = $props();

  let name = $state('');
  let emoji = $state('');
  let image = $state<string | null>(null);
  let status = $state('');

  async function choosePhoto(e: { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      image = await resizeImage(file);
      status = '';
    } catch {
      status = 'Dit plaatje kan niet worden geopend. Kies een ander plaatje.';
    }
  }

  async function add() {
    const fav = { name: name.trim(), letter: firstLetter(name), image, emoji: image ? null : emoji.trim() };
    if (!fav.letter) {
      status = 'Vul een naam in die met een letter begint.';
    } else if (!fav.image && !fav.emoji) {
      status = 'Kies een plaatje of vul een emoji in.';
    } else {
      await favourites.add(fav);
      name = '';
      emoji = '';
      image = null;
      status = '';
      onadded();
    }
  }
</script>

<div class="fav-form">
  <input type="text" bind:value={name} placeholder="Naam, bijv. Bluey" autocomplete="off" />
  <label class="file">
    <Icon name="camera" />Plaatje kiezen<input type="file" accept="image/*" onchange={choosePhoto} />
  </label>
  <input type="text" bind:value={emoji} placeholder="of een emoji" class="emoji-input" maxlength="4" />
  <div class="fav-preview">
    {#if image}<img src={image} alt="" />{/if}
  </div>
  <button class="add" onclick={add}>Toevoegen</button>
</div>
<p class="status">{status}</p>
