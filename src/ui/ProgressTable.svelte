<script lang="ts">
  import { progress } from '../rules/store.ts';

  // What went wrong most often comes first.
  const rows = Object.entries(progress.get())
    .map(([key, count]) => ({ key, ...count }))
    .sort((a, b) => b.fout - a.fout || a.key.localeCompare(b.key));

  function label(key: string): string {
    const [kind, value = ''] = key.split(':');
    if (kind === 'letter') return `letter ${value.toUpperCase()}`;
    if (kind === 'schrijf') return `schrijven ${value}`;
    if (kind === 'teken') return `tekenen ${value}`;
    if (kind === 'woord') return `woord ${value}`;
    if (kind === 'som') return `som ${value.replace('-', ' − ').replace('+', ' + ')}`;
    return `getal ${value}`;
  }
</script>

<p>Verdiende sterren: {progress.stars()}</p>
{#if rows.length}
  <table class="progress">
    <thead>
      <tr>
        <th></th>
        <th>goed</th>
        <th>fout</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as { key, goed, fout } (key)}
        <tr>
          <td>{label(key)}</td>
          <td>{goed}</td>
          <td>{fout}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{:else}
  <p class="small">Nog niet gespeeld.</p>
{/if}
