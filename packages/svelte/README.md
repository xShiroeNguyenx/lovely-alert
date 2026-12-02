# @lovely-alert/svelte

Svelte 5 bindings for [`lovely-alert`](https://www.npmjs.com/package/lovely-alert): a
`<Dialog bind:open>` component, helpers to use snippets and components as content, and
`<Toaster>`. Safe to render on the server.

```bash
npm install @lovely-alert/svelte@next
```

Everything from `lovely-alert` is re-exported (`toast`, `confirm`, `prompt`, `dialog`…), so one
import is enough.

## `<Dialog>`

```svelte
<script lang="ts">
  import { Dialog } from '@lovely-alert/svelte'

  let open = $state(false)
</script>

<button onclick={() => (open = true)}>Delete</button>
<Dialog
  bind:open
  tone="danger"
  title="Delete this file?"
  description="It will be gone for everyone."
  confirm="Delete"
  cancel="Keep"
  onConfirm={() => api.delete()}
  onresult={(result) => console.log(result.status)}
>
  <FileSummary />
</Dialog>
```

- The children are the body. They render with the contexts around `<Dialog>` (`getContext`
  works) and keep their state when other props change.
- `open` goes back to `false` when the dialog closes itself (an action, Escape, the backdrop…).
- `onresult` gets the `DialogResult` once the dialog is gone.
- Every other `dialog()` option is a prop of the same name.

## Snippets and components as content

```svelte
<script lang="ts">
  import { component, snippet, toast } from '@lovely-alert/svelte'
  import Undo from './Undo.svelte'
</script>

{#snippet saved(name: string)}
  Saved <b>{name}</b>
{/snippet}

<button onclick={() => toast.success(snippet(saved, file.name))}>Save</button>
<button onclick={() => toast(component(Undo, { id }))}>Delete</button>
```

`snippet(fn, arg?)` and `component(Component, props?)` work anywhere the core takes content
(titles, descriptions, bodies, icons, toasts, `handle.update()`), and are unmounted when that
content goes away. To let that content see a component's contexts, call `bindContent()` while
the component initialises and use the `snippet` / `component` it returns.

## `<Toaster>` (optional)

```svelte
<Toaster position="top-center" max={4} duration={5000} />
```

## License

MIT
