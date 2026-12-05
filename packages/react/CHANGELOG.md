# @lovely-alert/react

## 1.0.0-beta.2

### Patch Changes

- Published with npm trusted publishing from GitHub Actions: the package now carries a provenance attestation that links it to the exact source commit and workflow. No code changes.

## 1.0.0-beta.1

### Major Changes

- Rewritten for lovely-alert 1.0.
  - A controlled `<Dialog>` whose content keeps React context and state.
  - Hooks `useConfirm`, `useAlert`, `usePrompt`, `useDialog`, `useToast` and `useLovely` that accept React nodes. Unmounting dismisses only the dialogs that component opened.
  - Optional `<LovelyProvider>` and `<Toaster>`.
  - The whole core API is re-exported. Ships as a client module ("use client").

## 0.1.1

### Patch Changes

- docs: add live demo links
- Updated dependencies
  - lovely-alert@0.1.1

## 0.1.0

### Minor Changes

- c6c5fe5: Initial public release (0.1.0).

  - **lovely-alert** — modern, accessible, themeable alert / modal / toast core (vanilla TS, zero runtime deps): light/dark/auto theming, full WAI-ARIA, 18 input types with sync/async validation, stacking toasts, timers & progress steps, fluent builder, effects (confetti/sound), runtime theme builder, and i18n (en + vi).
  - **@lovely-alert/react** / **@lovely-alert/vue** — framework bindings (hook / plugin + composable).
  - **@lovely-alert/catalog** — shared example catalog (single source of truth for docs/MCP/tests).
  - **lovely-alert-mcp** — MCP server (stdio + HTTP) exposing the catalog, code generation, API reference and theme tooling.

### Patch Changes

- Updated dependencies [c6c5fe5]
  - lovely-alert@0.1.0
