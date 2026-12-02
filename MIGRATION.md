# Migrating from 0.x to 1.0

LovelyAlert 1.0 is a rewrite. The package names stay the same, but the API, the markup and the
styling are new. This page maps every 0.x call and option to its 1.0 equivalent.

> The MCP server can do most of this for you: the `migrate_from_0x` tool rewrites 0.x snippets
> and lists what needs a human decision.

## What changed, in short

- **Named functions instead of a `la` object.** `import { confirm, toast } from 'lovely-alert'`.
  Unused features are dropped by your bundler.
- **Native platform features.** Dialogs are real `<dialog>` elements in the top layer. Focus
  trapping, focus return, `inert` and Escape come from the browser.
- **Strings are always text.** `html` was inserted raw in 0.x. In 1.0, markup is opt-in with
  `html()` (sanitized by the browser) or `trusted()` (inserted as-is).
- **Results are a tagged union.** You get `{ status: 'confirmed' | 'denied' | 'dismissed', value, reason }`
  instead of three booleans.
- **Modern browsers only.** You need Chrome or Edge 123+, Firefox 129+, or Safari 17.5+. The UMD
  build is gone, and an IIFE build replaces it for CDNs.

## Calls

| 0.x | 1.0 |
|---|---|
| `la.open(options)` | `await dialog(options).result` |
| `la.success / error / warning / info / question(title, text, opts)` | `alert({ title, description: text, tone: 'success' \| 'danger' \| 'warning' \| 'info' \| 'question', ...opts })` |
| `la.confirm(title, { confirmText, cancelText, danger })` | `confirm({ title, confirm: confirmText, cancel: cancelText, tone: danger ? 'danger' : undefined })` → `boolean` |
| `la.prompt(title, { input, placeholder, value, validate })` | `prompt({ title, input: { type: input }, placeholder, value, validate })` → value or `null` |
| `la.toast.show / success / error / warning / info / question(title, opts)` | `toast(title, opts)`, `toast.success(…)`, `toast.error(…)`, `toast.warning(…)`, `toast.info(…)` |
| `la.chain(steps)` | `steps([...])`: one dialog with Next/Back that resolves with every step's values |
| `la.build().title(…).show()` | A plain options object: `dialog({ title: … })` |
| `la.mixin(preset)` | A wrapper of your own: `const ask = (o) => confirm({ ...preset, ...o })`, or `createLovely(config)` for an isolated instance |
| `la.update(patch)` / `la.close(result)` | `const d = dialog(…); d.update(patch); d.close(value)` |
| `la.current()` / `la.isVisible()` | Keep the handle `dialog()` returns. Several dialogs can be open now (see `stacking`). |
| `la.theme.set(name)` | `configure({ theme: 'auto' \| 'light' \| 'dark' \| 'inherit' })` |
| `la.theme.define(name, tokens)` / `la.theme.export(name)` | `defineTheme(tokens, { name })` / `themeCss(tokens, { name })` (token names below) |
| `la.locale.set('vi')` | `import { vi } from 'lovely-alert/locales/vi'; configure({ locale: vi })` |
| `la.confetti(opts)` | `import { confetti } from 'lovely-alert/effects'; confetti(opts)` |
| `la.VERSION` | `import { VERSION } from 'lovely-alert'` |
| CDN: `LovelyAlert.la.success(…)` (UMD) | `LovelyAlert.alert({ … })` from `dist/lovely-alert.iife.js` |

## Results

```ts
// 0.x
const r = await la.open({ … })   // { confirmed, denied, dismissed, value, dismissReason }
if (r.confirmed) use(r.value)

// 1.0
const r = await dialog({ … }).result
if (r.status === 'confirmed') use(r.value)
if (r.status === 'dismissed') console.log(r.reason) // 'cancel' | 'escape' | 'outside' | 'close' | 'timer' | 'replaced' | 'abort' | 'drag' | 'api' | 'unavailable'
```

The 0.x reason `'esc'` is now `'escape'`, `'backdrop'` is now `'outside'`, and `'superseded'`
is now `'replaced'`. A dismissed dialog is never an error, so `result` never rejects.

## Options

| 0.x option | 1.0 |
|---|---|
| `title` | `title` |
| `text` | `description` |
| `html` | `description: html('<b>…</b>')` (sanitized) or `body: html(…)`. Use `trusted(…)` only for markup you fully control. A DOM `Node` or a render function `(slot) => …` also works. |
| `footer` | Put it in `body` |
| `icon: 'success' \| 'error' \| 'warning' \| 'info' \| 'question'` | `tone: 'success' \| 'danger' \| 'warning' \| 'info' \| 'question'` (the tone also colours the confirm button) |
| `iconColor` | `defineTheme({ success: '…' })` or a class with `--la-tone` |
| `iconHtml` | `icon: trusted('<svg…>')`, a `Node`, or a render function |
| `image` | Put an `<img>` in `body` |
| `template` | Removed |
| `buttons: { confirm, deny, cancel }` | Top-level `confirm`, `deny`, `cancel`: a label, `{ label, variant }`, or `false` |
| `reverseButtons` | Removed: the order follows platform convention (primary last) |
| `styledButtons`, `customClass`, `showClass`, `hideClass` | `class` on the dialog plus CSS. All styles are in `@layer lovely-alert.*`, so your own CSS wins without `!important`. |
| `closeButton` | `closeButton: true` |
| `loaderHtml` | Removed: a pending `onConfirm` shows a spinner on the button |
| `position` | Dialogs are centred (or a bottom sheet on phones). Toasts: `position: 'top-start' \| 'top-center' \| 'top-end' \| 'bottom-start' \| 'bottom-center' \| 'bottom-end'`. |
| `grow: 'fullscreen' \| 'row' \| 'column'` | `width: '…'`, or `presentation: 'sheet'` |
| `width` | `width` |
| `padding`, `background`, `color` | Theme tokens: `defineTheme({ surface, onSurface, … })`, or CSS on a `class` |
| `backdrop` | `defineTheme({ backdrop: '…' })` |
| `target` | `createLovely({ target })` |
| `heightAuto`, `scrollbarPadding` | Removed: scroll lock reserves the scrollbar gutter itself |
| `theme` | `theme`, per dialog, or `configure({ theme })` |
| `animation: false` | Removed. Motion follows `prefers-reduced-motion`. |
| `draggable` | Removed. Sheets can be dragged down to dismiss. |
| `topLayer` | Always on |
| `confetti: true` | `confetti()` from `lovely-alert/effects`, called where you want it |
| `sound` | `chime(tone)` from `lovely-alert/effects` |
| `toast: true` | Use `toast(…)` |
| `timer`, `timerProgressBar` | Dialogs: `timer` (a countdown bar is shown automatically). Toasts: `duration`. |
| `input` + input options | `prompt({ input: { type, … } })` or `form({ fields })`. Field types: text, email, password, url, tel, search, date, time, datetime-local, month, week, color, number, range, textarea, select, radio, checkbox, switch. |
| `input: 'otp' \| 'rating' \| 'tags'` | `otp()`, `rating()`, `tags()` from `lovely-alert/inputs` |
| `allowOutsideClick`, `allowEscapeKey` | `dismissible: { outside, escape }`, or `dismissible: false` |
| `allowEnterKey` | Native: Enter submits from a text field |
| `stopKeydownPropagation`, `keydownListenerCapture` | Removed: no document-level key listeners any more |
| `autoFocus`, `returnFocus` | Native. The first field, or the confirm button, gets focus; destructive dialogs focus Cancel. Focus returns to the trigger. |
| `rtl` | Set `dir="rtl"` on your page. All styles use logical properties. |
| `progressSteps`, `currentProgressStep`, `progressStepsDistance` | `steps([...])` draws its own progress |
| `preConfirm` | `onConfirm`: return a value to resolve with, `false` to stay open, or throw to show the error in the dialog |
| `preDeny` | `onDeny` (return `false` to stay open) |
| `returnInputValueOnDeny` | Removed |
| `didOpen` / `didClose` | `onOpen(element)` / `onClose(result)` |
| `didRender`, `willOpen`, `willClose`, `didDestroy` | Removed. Use `onOpen` / `onClose`, or render functions, whose returned cleanup runs when the content goes. |

New in 1.0, with no 0.x equivalent:
- `from`: the element the dialog grows out of.
- `presentation`: `auto` turns into a bottom sheet on narrow screens.
- `stacking`: `stack`, `replace` or `queue`.
- `signal`: an `AbortSignal` that dismisses the dialog.
- `eyebrow`.
- `role: 'alertdialog'`.
- `form()` and Standard Schema validation.
- `toast.promise()`, toasts updated by `id`, swipe to dismiss, and `max` with a queue.
- `<lovely-dialog>` from `lovely-alert/elements`.

## Theme tokens

0.x tokens were `--la-bg`, `--la-fg`, `--la-primary`, and so on. In 1.0, `defineTheme()` accepts
these names (each maps to a `--la-*` custom property): `font`, `accent`, `onAccent`, `surface`,
`onSurface`, `muted`, `border`, `backdrop`, `focus`, `success`, `danger`, `warning`, `info`,
`question`, `onTone`, `radius`, `radiusControl`, `width`, `shadow`, `toastBg`, `toastFg`,
`toastWidth`. A value may be `{ light, dark }`.

| 0.x | 1.0 |
|---|---|
| `--la-bg` | `surface` (`--la-surface`) |
| `--la-fg` | `onSurface` |
| `--la-muted` | `muted` |
| `--la-primary` / `--la-primary-fg` | `accent` / `onAccent` |
| `--la-danger`, `--la-success`, … | `danger`, `success`, … |
| `--la-popup-radius` | `radius` |
| `--la-popup-shadow` | `shadow` |
| `--la-backdrop` | `backdrop` |
| `--la-focus-ring` | `focus` |
| `--la-input-bg`, `--la-input-border` | Derived from `surface` and `border` |

The built-in skins are `solid` (default), `glass` and `minimal`. Pick one with `configure({ skin })`.

## Framework packages

The React, Vue and Svelte packages re-export the whole core API and add components and hooks.
See their READMEs for the details:
[React](packages/react/README.md) · [Vue](packages/vue/README.md) · [Svelte](packages/svelte/README.md) (new).

- **React:** the 0.x `useAlert()` returned the whole `la` object. In 1.0, each hook returns one
  function: `useAlert()`, `useConfirm()`, `usePrompt()`, `useDialog()`, `useToast()`. They
  accept React nodes as content, and there is also a controlled `<Dialog>` component.
  Unmounting a component dismisses only the dialogs it opened, never those of other
  components.
- **Vue:** the plugin is `app.use(LovelyAlert, config?)`. It also provides `$la`, the
  composables (`useConfirm()`, …) and `<LaDialog v-model:open>`.

## MCP server

`lovely-alert-mcp` keeps its name and its stdio/HTTP modes.
- **Tools:** `generate_alert` became `generate_code`, which takes structured parameters and
  supports a framework option. New tools are `migrate_from_0x` and `preview_alert` (a live
  preview in hosts that support MCP Apps).
- **HTTP mode:** it now listens on `127.0.0.1` by default and checks the request `Origin`.
