# LovelyAlert

Dialogs, toasts, forms and bottom sheets built on the platform, with spring motion. It comes
with React, Vue and Svelte bindings, and an MCP server so AI assistants write code that matches
the real API.

[![npm](https://img.shields.io/npm/v/lovely-alert/next?label=lovely-alert)](https://www.npmjs.com/package/lovely-alert)
[![CI](https://github.com/xShiroeNguyenx/lovely-alert/actions/workflows/ci.yml/badge.svg)](https://github.com/xShiroeNguyenx/lovely-alert/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**Docs, examples, playground and theme builder:** https://xshiroenguyenx.github.io/lovely-alert/

```bash
npm install lovely-alert@next
```

```ts
import { confirm, toast } from 'lovely-alert'

if (await confirm({ title: 'Delete project?', tone: 'danger', confirm: 'Delete' })) {
  toast.success('Project deleted')
}
```

## Packages

| Package | |
|---|---|
| [`lovely-alert`](packages/core) | The library: dialogs, toasts, forms, sheets, themes. No dependencies. |
| [`@lovely-alert/react`](packages/react) | `<Dialog>`, `useConfirm()` and friends; React nodes as content |
| [`@lovely-alert/vue`](packages/vue) | Plugin, `<LaDialog v-model:open>`, composables |
| [`@lovely-alert/svelte`](packages/svelte) | `<Dialog bind:open>`; snippets and components as content |
| [`lovely-alert-mcp`](packages/mcp) | MCP server: examples, API reference, option validation, code generation, 0.x migration, live previews |
| [`@lovely-alert/catalog`](shared/catalog) | The typed examples and option reference behind the docs and the MCP server |

Upgrading from 0.x? Read [MIGRATION.md](MIGRATION.md).

## Development

You need Node 24 and pnpm 9.

```bash
pnpm install
pnpm dev          # core playground at http://localhost:5173
pnpm --filter @lovely-alert/docs dev
```

Before a commit, every step below must pass:

```bash
pnpm lint
pnpm build        # builds every package in dependency order
pnpm typecheck
pnpm test         # unit tests + browser tests (Chromium, Firefox, WebKit via Playwright)
pnpm check:dist   # server-safe import smoke + per-feature size budgets
```

Install the test browsers once with `pnpm --filter lovely-alert exec playwright install`.

## Releasing

Releases are tag-driven (`.github/workflows/release.yml`) and use npm trusted publishing (OIDC), so no npm token is stored. Bump the versions, commit, push
`main`, then push a `vX.Y.Z` tag that matches the versions. The workflow runs the whole gate
before publishing. Pre-releases such as `1.0.0-beta.0` are published to the `next` dist-tag.

## License

MIT
