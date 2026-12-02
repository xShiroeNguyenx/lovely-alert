<script lang="ts">
import { Dialog, type DialogResult } from '../../lib/index.js'

let { onresult }: { onresult: (result: DialogResult) => void } = $props()
let open = $state(false)
</script>

<button type="button" onclick={() => (open = true)}>Open</button>
<output data-testid="state">{open}</output>
<Dialog bind:open title="Delete file?" description="This cannot be undone." {onresult}>
  <p data-testid="body">Body</p>
</Dialog>
