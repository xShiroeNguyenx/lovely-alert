# lovely-alert

Dialogs, toasts, forms and bottom sheets built on the platform: native `<dialog>`, the top
layer, popovers and CSS springs. A dialog grows out of the button you pressed and returns
to it. On a phone it becomes a sheet you can drag down. It works in any framework or none.

```bash
npm install lovely-alert@next
```

```ts
import { confirm, toast } from 'lovely-alert'

button.addEventListener('click', async (event) => {
  const ok = await confirm({
    title: 'Delete project?',
    description: 'All 14 files will be removed. This cannot be undone.',
    tone: 'danger',
    confirm: 'Delete',
    from: event, // the dialog grows out of the button
  })
  if (ok) toast.success('Project deleted')
})
```

Styles are injected on first use as a constructable stylesheet, so you need no `<style>` tag and
no CSP exception. To link them yourself, import `lovely-alert/styles.css` and call
`configure({ injectStyles: false })`.

## What's inside

| | |
|---|---|
| `alert()`, `confirm()`, `dialog()` | Native modal dialogs. Results are `{ status: 'confirmed' \| 'denied' \| 'dismissed', value, reason }`. `onConfirm` can be async, and its errors show inside the dialog. Dialogs can stack, replace each other or queue. |
| `toast()` | Pills that turn into cards when they have more to say. Includes `toast.promise()`, updates by `id`, a stack that spreads out on hover, swipe to dismiss and `max` with a queue. |
| `prompt()`, `form()`, `steps()` | Typed values inferred from your fields. Validation layers the browser's own checks, async per-field `validate`, any [Standard Schema](https://standardschema.dev) (Zod, Valibot, ArkType) and form-level `validate`. |
| `lovely-alert/inputs` | `otp()`, `rating()`, `tags()` |
| `lovely-alert/effects` | `confetti()` (drawn above open dialogs) and `chime(tone)` |
| `lovely-alert/elements` | `<lovely-dialog>`, opened with `<button commandfor="…" command="--open">` with no JavaScript |
| `defineTheme()`, `themeCss()` | Theme tokens, including `{ light, dark }` pairs, and the `solid`, `glass` and `minimal` skins |
| `createLovely()`, `configure()` | Isolated instances and app-wide defaults (theme, skin, locale, toast position…) |

### Content is safe by default

Strings are always inserted as text. For anything richer, pass one of:
- a DOM `Node`
- a render function `(slot) => …`, which may return a cleanup
- `html('<b>…</b>')`, sanitized by the browser
- `trusted(markup)`, inserted as-is, for markup you fully control

### Forms

```ts
import { form } from 'lovely-alert'

const invite = await form({
  title: 'Invite a teammate',
  fields: {
    email: { type: 'email', label: 'Email', required: true },
    role: { type: 'radio', label: 'Role', options: ['Viewer', 'Editor'], value: 'Viewer' },
    notify: { type: 'switch', label: 'Send a welcome message' },
  },
})
// invite: { email: string; role: string; notify: boolean } | null
```

### CDN

```html
<script src="https://cdn.jsdelivr.net/npm/lovely-alert@next/dist/lovely-alert.iife.js"></script>
<script>
  LovelyAlert.toast.success('Hello')
</script>
```

The IIFE build includes the inputs, effects and `<lovely-dialog>`.

## Frameworks

[`@lovely-alert/react`](https://www.npmjs.com/package/@lovely-alert/react),
[`@lovely-alert/vue`](https://www.npmjs.com/package/@lovely-alert/vue) and
[`@lovely-alert/svelte`](https://www.npmjs.com/package/@lovely-alert/svelte) re-export everything
here and add components and hooks that accept framework content.

## Browser support

Chrome and Edge 123+, Firefox 129+, Safari 17.5+. The code runs safely on the server: nothing
touches the DOM at import time, and opening a dialog without a DOM resolves as
`{ status: 'dismissed', reason: 'unavailable' }`.

## Size

Measured with `pnpm --filter lovely-alert size`, minified and gzipped, CSS included, for what
an app actually imports:
- `confirm()` alone: about 9 kB
- `toast()` alone: about 8 kB
- the forms: about 12.7 kB
- the whole main entry: about 18 kB

## Coming from 0.x

1.0 is a rewrite with a new API. See
[MIGRATION.md](https://github.com/xShiroeNguyenx/lovely-alert/blob/main/MIGRATION.md). The MCP
server's `migrate_from_0x` tool can convert snippets for you.

## License

MIT
