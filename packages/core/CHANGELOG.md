# lovely-alert

## 1.0.0-beta.2

### Patch Changes

- Published with npm trusted publishing from GitHub Actions: the package now carries a provenance attestation that links it to the exact source commit and workflow. No code changes.

## 1.0.0-beta.1

### Major Changes

- Rewritten from scratch on native platform features. The 0.x API is gone; see MIGRATION.md.
  - **Dialogs:** `alert()`, `confirm()`, `dialog()` on `<dialog>.showModal()`. They grow out of the element that opened them and spring back into it, become bottom sheets you can drag down on narrow screens, and stack, replace or queue. `onConfirm`/`onDeny` show a busy state and errors inside the dialog. `update()` springs to the new height.
  - **Toasts:** `toast()` and its variants, `toast.promise()`, update by id, a collapsed stack that spreads out on hover or focus, swipe to dismiss, `max` with a queue, six positions. Toasts stay clickable above a modal dialog.
  - **Forms:** `prompt()`, `form()` and `steps()`, with types inferred from the fields. Validation runs the browser's checks first, then each field's async `validate`, then a Standard Schema (Zod, Valibot, ArkType) and a form-level `validate`.
  - **New entries:** `lovely-alert/inputs` (`otp()`, `rating()`, `tags()`), `lovely-alert/effects` (`confetti()`, `chime()`), `lovely-alert/elements` (`<lovely-dialog>` with `commandfor`), `lovely-alert/locales/vi`, `lovely-alert/styles.css`, and a single-file IIFE build for CDNs.
  - **Content:** strings are always text. Markup is opt-in through `html()` (sanitized) or `trusted()`. Render functions may return a cleanup.
  - **Theming:** `defineTheme()` / `themeCss()` with validated tokens, `light-dark()` and `oklch()` colours, skins `solid`, `glass` and `minimal`, and styles in cascade layers so your own CSS wins.
  - **Instances:** `createLovely()` gives isolated instances; `configure()` sets defaults.
- Requires Chrome/Edge 123+, Firefox 129+ or Safari 17.5+.

## 0.1.1

### Patch Changes

- docs: add live demo links

## 0.1.0

### Minor Changes

- c6c5fe5: Initial public release (0.1.0).

  - **lovely-alert** — modern, accessible, themeable alert / modal / toast core (vanilla TS, zero runtime deps): light/dark/auto theming, full WAI-ARIA, 18 input types with sync/async validation, stacking toasts, timers & progress steps, fluent builder, effects (confetti/sound), runtime theme builder, and i18n (en + vi).
  - **@lovely-alert/react** / **@lovely-alert/vue** — framework bindings (hook / plugin + composable).
  - **@lovely-alert/catalog** — shared example catalog (single source of truth for docs/MCP/tests).
  - **lovely-alert-mcp** — MCP server (stdio + HTTP) exposing the catalog, code generation, API reference and theme tooling.
