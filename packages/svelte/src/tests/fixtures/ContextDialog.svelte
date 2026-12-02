<script lang="ts">
import { setContext } from 'svelte'
import { Dialog } from '../../lib/index.js'
import ShowTheme from './ShowTheme.svelte'

setContext('theme', 'dark')
</script>

<Dialog open title="Context">
  <ShowTheme />
</Dialog>
