<script lang="ts">
import { defineComponent, ref } from 'vue'
import { type DialogResult, LaDialog } from '../index'

export default defineComponent({
  components: { LaDialog },
  emits: {
    change: (_open: boolean) => true,
    done: (_result: DialogResult) => true,
  },
  setup() {
    return { open: ref(false) }
  },
})
</script>

<template>
  <button type="button" @click="open = true">Open</button>
  <output data-testid="state">{{ open }}</output>
  <LaDialog
    v-model:open="open"
    title="Delete file?"
    @update:open="$emit('change', $event)"
    @result="$emit('done', $event)"
  >
    <template #description><em>This cannot be undone.</em></template>
    <p data-testid="body">Body</p>
  </LaDialog>
</template>
