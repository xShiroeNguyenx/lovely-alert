#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { startHttpServer } from './http.js'
import { createServer } from './server.js'
import { VERSION } from './version.js'

const HELP = `lovely-alert-mcp ${VERSION}: the LovelyAlert MCP server

Usage:
  lovely-alert-mcp                 serve over stdio (what MCP clients launch)
  lovely-alert-mcp --http [opts]   serve Streamable HTTP at /mcp

HTTP options:
  --port <n>            port (default 3000; 0 picks a free one)
  --host <h>            interface to bind (default 127.0.0.1)
  --allow-origin <o>    allow browser requests from this origin (repeatable, or "*")
  --max-body <bytes>    largest request body (default 1048576)

  -h, --help            show this help
  -v, --version         print the version`

const { values } = parseArgs({
  options: {
    http: { type: 'boolean', default: false },
    port: { type: 'string' },
    host: { type: 'string' },
    'allow-origin': { type: 'string', multiple: true },
    'max-body': { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
    version: { type: 'boolean', short: 'v', default: false },
  },
  strict: true,
})

function number(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) {
    process.stderr.write(`--${name} must be a non-negative integer, got "${value}".\n`)
    process.exit(2)
  }
  return parsed
}

if (values.help) {
  process.stdout.write(`${HELP}\n`)
} else if (values.version) {
  process.stdout.write(`${VERSION}\n`)
} else if (values.http) {
  const running = await startHttpServer({
    port: number('port', values.port) ?? 3000,
    host: values.host,
    allowOrigins: (values['allow-origin'] ?? [])
      .flatMap((origin) => origin.split(','))
      .map((origin) => origin.trim())
      .filter(Boolean),
    maxBodyBytes: number('max-body', values['max-body']),
  })
  // stdout stays clean for tools that parse it; status goes to stderr.
  process.stderr.write(`lovely-alert-mcp ${VERSION} listening on ${running.url}\n`)
  const stop = (): void => {
    void running.close().then(() => process.exit(0))
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
} else {
  serveStdio(() => createServer(), {
    onerror: (error) => process.stderr.write(`lovely-alert-mcp: ${error.message}\n`),
  })
}
