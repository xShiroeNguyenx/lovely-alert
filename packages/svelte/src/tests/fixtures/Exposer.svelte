<script lang="ts">
import { onMount } from 'svelte'
import { bindContent } from '../../lib/index.js'
import ShowTheme from './ShowTheme.svelte'

let { onready }: { onready: (helpers: unknown) => void } = $props()
// Must run while the component initialises, to capture its contexts.
const bound = bindContent()
onMount(() => onready({ bound, ShowTheme, saved }))
</script>

{#snippet saved(name: unknown)}
  <b>Saved {name}</b>
{/snippet}
