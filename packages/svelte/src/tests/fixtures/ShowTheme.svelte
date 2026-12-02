<script lang="ts">
import { getContext } from 'svelte'

const theme = getContext<string | undefined>('theme') ?? 'none'
</script>

<span data-testid="theme">{theme}</span>
