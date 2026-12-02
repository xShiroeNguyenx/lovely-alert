# @lovely-alert/react

React bindings for [`lovely-alert`](https://www.npmjs.com/package/lovely-alert): a controlled
`<Dialog>`, hooks that accept React nodes as content, an optional `<LovelyProvider>` and
`<Toaster>`. Works with React 18.3 and 19. Safe to import during server rendering; the entry is
marked `"use client"`.

```bash
npm install @lovely-alert/react@next
```

Everything from `lovely-alert` is re-exported, so one import is enough:

```tsx
import { Dialog, toast, useConfirm } from '@lovely-alert/react'
```

## `<Dialog>`

A controlled dialog. `children` is the body; `title`, `description`, `eyebrow` and `icon` take
any React node. They render through portals, so they see the context around `<Dialog>` and keep
their state when other props change.

```tsx
function DeleteButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Delete</button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        tone="danger"
        title="Delete this file?"
        description={<>It will be gone for <b>everyone</b>.</>}
        confirm="Delete"
        cancel="Keep"
        onConfirm={() => api.delete()}
        onResult={(result) => console.log(result.status)}
      >
        <FileSummary />
      </Dialog>
    </>
  )
}
```

- `onOpenChange(false)` fires when the dialog closes itself (an action, Escape, the backdrop…).
- `onResult` gets the `DialogResult` once the dialog is gone.
- Every other `dialog()` option (`tone`, `confirm`, `deny`, `cancel`, `dismissible`, `presentation`,
  `timer`, `width`…) is a prop of the same name.

## Hooks

```tsx
const confirm = useConfirm()
const prompt = usePrompt()
const toast = useToast()

async function rename() {
  const name = await prompt({ title: <>Rename <code>{file}</code></>, value: file })
  if (name && (await confirm(`Rename to ${name}?`))) toast.success(<b>Renamed</b>)
}
```

`useConfirm()`, `useAlert()`, `usePrompt()`, `useDialog()` and `useToast()` (or `useLovely()` for
all of them) return functions that are stable across renders and accept React nodes wherever the
core accepts content, including `handle.update()` and `toast.promise()` messages.

When the component that called the hook unmounts, the dialogs **it** opened are dismissed.
Dialogs opened anywhere else, and toasts, are left alone.

## `<LovelyProvider>` (optional)

Without a provider, React content passed to the hooks renders in a separate React root, so it
does not see your context. Put a provider near the root and that content renders as portals from
there instead, with the context around the provider:

```tsx
<ThemeProvider>
  <LovelyProvider>
    <App />
  </LovelyProvider>
</ThemeProvider>
```

`<LovelyProvider instance={createLovely(config)}>` makes the hooks and `<Dialog>`s below it use an
isolated instance.

## `<Toaster>` (optional)

Toasts work without it. Use it to configure the default instance's toasts from JSX:

```tsx
<Toaster position="top-center" max={4} duration={5000} theme="dark" />
```

## Content without React

Strings, numbers, DOM nodes, `html()` / `trusted()` markup and render functions are passed to the
core as they are. `toContent(node)` converts a React node into core content yourself.

## License

MIT
