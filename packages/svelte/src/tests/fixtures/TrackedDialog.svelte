<script lang="ts">
import { Dialog } from '../../lib/index.js'
import Tracked from './Tracked.svelte'

let { open, log, title = 'Tracked' }: { open: boolean; log: string[]; title?: string } = $props()
let count = $state(0)
</script>

<Dialog {open} {title} tone="info">
  <Tracked {log} />
  <button type="button" data-testid="counter" onclick={() => count++}>{count}</button>
</Dialog>
