<script lang="ts">
  import { favourites, progress, settings, type Settings } from '../rules/store.ts';
  import type { Favourite } from '../rules/types.ts';
  import BackButton from '../ui/BackButton.svelte';
  import FavouriteCard from '../ui/FavouriteCard.svelte';
  import FavouriteForm from '../ui/FavouriteForm.svelte';
  import ProgressTable from '../ui/ProgressTable.svelte';

  const { onback }: { onback: () => void } = $props();

  const saved = settings.get();
  const change = (patch: Partial<Settings>) => settings.set(patch);
  const checked = (e: { currentTarget: HTMLInputElement }) => e.currentTarget.checked;

  let favs = $state.raw<Favourite[]>([]);
  let cleared = $state(0);

  async function load() {
    favs = await favourites.all();
  }
  void load();

  function clear() {
    if (!confirm('Voortgang en sterren wissen?')) return;
    progress.reset();
    cleared++;
  }
</script>

<main class="parent">
  <BackButton onclick={onback} />
  <h2>Voor ouders</h2>

  <section>
    <h3>Instellingen</h3>
    <label>
      Naam van je kind
      <input
        type="text"
        value={saved.childName}
        placeholder="bijv. Max"
        autocomplete="off"
        onchange={(e) => change({ childName: e.currentTarget.value.trim() })}
      />
    </label>
    <p class="small">De letters van zijn naam komen vaker voor en zijn gemarkeerd bij Letters.</p>
    <label class="check">
      <input type="checkbox" checked={saved.uppercase} onchange={(e) => change({ uppercase: checked(e) })} />
      Hoofdletters gebruiken (uit = kleine letters, zoals op school)
    </label>
    <label class="check">
      <input type="checkbox" checked={saved.numberRounds} onchange={(e) => change({ numberRounds: checked(e) })} />
      Spelen: ook tellen, sommen en cijfers (uit = alleen letters en woorden)
    </label>
    <label class="check">
      <input type="checkbox" checked={saved.minus} onchange={(e) => change({ minus: checked(e) })} />
      Rekenen: ook minsommen (uit = alleen plus)
    </label>
  </section>

  <section>
    <h3>Favorieten</h3>
    <p class="small">
      Voeg dingen toe die hij leuk vindt: Bluey, Kai uit Ninjago, Chase, Elsa, zijn eigen Lego-poppetje. Maak een foto
      of kies een plaatje uit je fotobibliotheek. De eerste letter wordt vanzelf bepaald. Spreek daarna de naam in, dan
      zegt het spel hem met jouw stem.
    </p>
    <FavouriteForm onadded={load} />
    <div class="fav-list">
      {#each favs as fav (fav.id)}
        <FavouriteCard {fav} onchanged={load} />
      {:else}
        <p class="small">Nog geen favorieten.</p>
      {/each}
    </div>
  </section>

  <section>
    <h3>Voortgang</h3>
    {#key cleared}<ProgressTable />{/key}
    <button class="reset" onclick={clear}>Voortgang wissen</button>
  </section>
</main>
