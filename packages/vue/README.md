# @lovely-alert/vue

Vue 3.5 bindings for [`lovely-alert`](https://www.npmjs.com/package/lovely-alert): a plugin, a
`<LaDialog v-model:open>` component with slots, composables that accept VNodes as content, and
`<Toaster>`. Safe to import during server rendering.

```bash
npm install @lovely-alert/vue@next
```

Everything from `lovely-alert` is re-exported, so one import is enough.

## Plugin (optional)

```ts
import { LovelyAlert } from '@lovely-alert/vue'

createApp(App).use(LovelyAlert, { theme: 'auto', toast: { position: 'top-center' } })
```

The options are applied with `configure()`. The plugin also exposes the overlay functions as
`$la` in templates (typed) and through `inject(LOVELY_KEY)`:

```vue
<button @click="$la.toast.success('Saved')">Save</button>
```

`app.use(LovelyAlert, { instance: createLovely(config) })` uses an isolated instance instead.

## `<LaDialog>`

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { LaDialog } from '@lovely-alert/vue'

const open = ref(false)
</script>

<template>
  <button @click="open = true">Delete</button>
  <LaDialog
    v-model:open="open"
    tone="danger"
    title="Delete this file?"
    confirm="Delete"
    cancel="Keep"
    @confirm="api.delete"
    @result="(result) => console.log(result.status)"
  >
    <template #description>It will be gone for <b>everyone</b>.</template>
    <FileSummary />
  </LaDialog>
</template>
```

- The default slot is the body; `title`, `description`, `eyebrow` and `icon` slots override the
  props of the same name. Slots are teleported into the dialog, so `provide`/`inject` works and
  their state survives prop changes.
- `update:open` is emitted with `false` when the dialog closes itself (an action, Escape, the
  backdrop…); `result` is emitted with the `DialogResult` once it is gone; `opened` once it is
  in the top layer.
- `@confirm` / `@deny` (the `onConfirm` / `onDeny` props) may return `false` to keep the dialog
  open, or a promise to show progress.
- The `<dialog>` element's extra classes go in `dialog-class`.

## Composables

```ts
const confirm = useConfirm()
const toast = useToast()

if (await confirm({ title: 'Publish?', body: h(Preview, { post }) })) {
  toast.success(h('b', 'Published'))
}
```

`useConfirm()`, `useAlert()`, `usePrompt()`, `useDialog()` and `useToast()` (or `useLovely()` for
all of them) accept VNodes wherever the core accepts content, including `handle.update()` and
`toast.promise()` messages. VNodes render with the app's context (components, directives and
app-level `provide`). When the component that called the composable unmounts, the dialogs
**it** opened are dismissed; everything else is left alone.

## `<Toaster>` (optional)

```vue
<Toaster position="top-center" :max="4" :duration="5000" />
```

## License

MIT
