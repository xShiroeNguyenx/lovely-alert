# lovely-alert-mcp

An [MCP](https://modelcontextprotocol.io) server for **LovelyAlert 1.0**: working examples, the
full option reference, deep validation of options, deterministic code generation (vanilla,
React, Vue, Svelte), theme CSS, a 0.x → 1.0 migrator, and live previews in hosts that support
MCP Apps.

Everything it knows comes from `@lovely-alert/catalog`: the same type-checked examples and option
reference the docs use, so its answers do not drift from the library.

## Set it up

Clients launch it on demand with `npx`; there is nothing to host. Node 22.18 or newer.

**Claude Code**

```sh
claude mcp add lovely-alert -- npx -y lovely-alert-mcp@next
```

**Claude Desktop** (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "lovely-alert": { "command": "npx", "args": ["-y", "lovely-alert-mcp@next"] }
  }
}
```

**Cursor** (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "lovely-alert": { "command": "npx", "args": ["-y", "lovely-alert-mcp@next"] }
  }
}
```

**VS Code** (`.vscode/mcp.json`)

```json
{
  "servers": {
    "lovely-alert": { "type": "stdio", "command": "npx", "args": ["-y", "lovely-alert-mcp@next"] }
  }
}
```

## Tools

| Tool | Input | What it does |
| --- | --- | --- |
| `list_examples` | `category?` | The example catalog (about 40 examples), with category counts. |
| `get_example` | `id`, `framework?` | One example with its runnable snippet; `framework` switches the import to `@lovely-alert/react`, `vue` or `svelte`. Unknown ids get a suggestion. |
| `search_examples` | `query`, `limit?` | Free-text search over titles, tags, descriptions, ids and code, best match first. |
| `get_api_reference` | `topic` | Functions and every option (type, default, description) for `dialog`, `toast`, `form`, `prompt`, `steps`, `fields`, `config`, `theme`, `inputs`, `effects`, `elements` or `all`. |
| `validate_options` | `kind`, `options` | Deep check of a JSON options object for `dialog`, `toast`, `form`, `prompt`, `config` or `theme`: unknown keys with did-you-mean (`titel` → `title`, `text` → `description`), wrong types, bad enum values, nested fields and choices. |
| `generate_code` | `kind`, `framework`, `title`, `description?`, `tone?`, labels, `fields?`, `steps?`, `async?`, toast `position?`/`actionLabel?`… | Code for `alert`, `confirm`, `dialog`, `prompt`, `form`, `steps`, `toast` or `toast-promise`. Plain JavaScript (a click handler) or a small React/Vue/Svelte component. No model involved: the same input always gives the same code. |
| `customize_theme` | `tokens`, `name?` | The CSS for a set of theme tokens (values may be `{ light, dark }`), produced by the library's own `themeCss()`. |
| `migrate_from_0x` | `code` | Converts 0.x `la.*` code (`la.fire/open`, `la.success/error/…`, `la.confirm`, `la.prompt`, `la.toast.*`, `la.build()…show()`, `la.chain`, `la.mixin`, `la.theme.*`, `la.locale.*`, `la.confetti`) and lists what needs a manual change. |
| `preview_alert` | same as `generate_code` | Renders the dialog, form or toast live in the chat (MCP Apps), and returns the code. Hosts without MCP Apps just get the code. |

Every tool returns structured content (with an output schema) plus a readable text fallback.

## Resources and prompts

- `lovely-alert://docs/overview`: what the library is and the main calls.
- `lovely-alert://reference`: the whole option reference as Markdown.
- `lovely-alert://catalog`: every example with its snippet, as JSON.
- `lovely-alert://themes`: the built-in skins and the theme tokens.
- `ui://lovely-alert/preview`: the MCP Apps view used by `preview_alert` (self-contained HTML; it
  loads nothing from the network).

Prompts: `confirm-destructive-action` (`action`, `target?`, `framework?`), `form-from-description`
(`description`, `framework?`) and `migrate-0x-code` (`code`).

## HTTP

```sh
npx lovely-alert-mcp@next --http                 # http://127.0.0.1:3000/mcp
npx lovely-alert-mcp@next --http --port 0        # any free port (printed on stderr)
```

| Option | Default | |
| --- | --- | --- |
| `--port <n>` | `3000` | `0` picks a free port. |
| `--host <h>` | `127.0.0.1` | Only this machine can connect. Binding another interface exposes the server to that network. |
| `--allow-origin <o>` | localhost only | Browser origins allowed besides localhost (repeatable, or `*`). Requests without an `Origin` header (non-browser clients) are always accepted. |
| `--max-body <bytes>` | `1048576` | Larger requests get `413`. |

On the loopback default, requests whose `Host` is not `localhost`/`127.0.0.1`/`[::1]` are refused
(DNS rebinding). Malformed JSON gets a JSON-RPC parse error (`-32700`).

## Use it from code

```ts
import { createServer, generateCode, migrateFrom0x, startHttpServer } from 'lovely-alert-mcp'

const { code } = generateCode({ kind: 'confirm', title: 'Delete project?', tone: 'danger', framework: 'react' })
const running = await startHttpServer({ port: 0 })
```

## License

MIT
