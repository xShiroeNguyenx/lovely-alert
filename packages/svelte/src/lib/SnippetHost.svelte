<script lang="ts">
import type { Snippet } from 'svelte'

// Renders a snippet passed in from elsewhere; mounted into a dialog or toast slot.
// A snippet without parameters simply ignores `arg`.
let { snippet, arg }: { snippet: Snippet<[unknown]>; arg?: unknown } = $props()
</script>

{@render snippet(arg)}
