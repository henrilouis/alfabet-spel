<script lang="ts">
  // A name with its first letter marked.
  const { name }: { name: string } = $props();
</script>

<span><b>{name.charAt(0)}</b>{name.slice(1)}</span>
