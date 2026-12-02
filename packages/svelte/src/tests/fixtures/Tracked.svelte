<script lang="ts">
import { onMount } from 'svelte'

// Reports its own mount and unmount, to prove content gets cleaned up.
let { log }: { log: string[] } = $props()

onMount(() => {
  log.push('mount')
  return () => log.push('unmount')
})
</script>

<span data-testid="tracked">tracked</span>
