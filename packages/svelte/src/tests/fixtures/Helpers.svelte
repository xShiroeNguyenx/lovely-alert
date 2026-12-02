<script lang="ts">
import { setContext } from 'svelte'
import Exposer from './Exposer.svelte'

// Gives `Exposer` a context, which content created through `bindContent()` should see.
let { onready }: { onready: (helpers: unknown) => void } = $props()
setContext('theme', 'from-parent')
</script>

<Exposer {onready} />
