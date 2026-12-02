import {
  createServer as createHttpServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { createServer } from './server.js'

export interface HttpOptions {
  /** Default: 3000. Use 0 for any free port. */
  port?: number
  /** Default: 127.0.0.1 (this machine only). */
  host?: string
  /**
   * Origins allowed besides localhost, e.g. `https://app.example.com`, or `*` for any. Requests
   * without an Origin header (non-browser clients) are always allowed.
   */
  allowOrigins?: string[]
  /** Largest request body in bytes. Default: 1 MiB. */
  maxBodyBytes?: number
  /** Endpoint path. Default: /mcp. */
  path?: string
}

export interface RunningHttpServer {
  url: string
  host: string
  port: number
  close(): Promise<void>
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

/** Whether a request's Origin may talk to the server. Pure. */
export function originAllowed(
  origin: string | undefined,
  allowOrigins: readonly string[] = [],
): boolean {
  if (origin === undefined) return true
  if (allowOrigins.includes('*') || allowOrigins.includes(origin)) return true
  try {
    return LOOPBACK.has(new URL(origin).hostname)
  } catch {
    return false
  }
}

function sendError(res: ServerResponse, status: number, code: number, message: string): void {
  if (res.headersSent) return
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code, message }, id: null }))
}

class TooLarge extends Error {}

async function readBody(req: IncomingMessage, limit: number): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = chunk as Buffer
    size += buffer.length
    if (size > limit) throw new TooLarge()
    chunks.push(buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * Serve MCP over Streamable HTTP. Binds to 127.0.0.1 by default, refuses browser requests from
 * origins other than localhost (unless allowed), caps the body size and answers malformed JSON
 * with a JSON-RPC parse error.
 */
export async function startHttpServer(options: HttpOptions = {}): Promise<RunningHttpServer> {
  const host = options.host ?? '127.0.0.1'
  const path = options.path ?? '/mcp'
  const maxBodyBytes = options.maxBodyBytes ?? 1024 * 1024
  const allowOrigins = options.allowOrigins ?? []
  const loopbackOnly = LOOPBACK.has(host)

  const handler = createMcpHandler(() => createServer(), { maxRequestBodySize: maxBodyBytes })
  const serve = toNodeHandler(handler, { maxRequestBodySize: maxBodyBytes })

  const server = createHttpServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (url.pathname !== path) {
        sendError(res, 404, -32601, `Not found. The MCP endpoint is ${path}.`)
        return
      }
      // DNS rebinding: a page on another site must not reach a loopback-only server by name.
      if (loopbackOnly) {
        const hostname = (req.headers.host ?? '').replace(/:\d+$/, '')
        if (!LOOPBACK.has(hostname)) {
          sendError(res, 403, -32000, `Host "${hostname}" is not allowed.`)
          return
        }
      }
      if (!originAllowed(req.headers.origin, allowOrigins)) {
        sendError(
          res,
          403,
          -32000,
          `Origin ${req.headers.origin} is not allowed. Start the server with --allow-origin to permit it.`,
        )
        return
      }
      if (req.method !== 'POST') {
        await serve(req, res)
        return
      }
      const declared = Number(req.headers['content-length'] ?? 0)
      if (declared > maxBodyBytes) {
        sendError(res, 413, -32600, `Request body too large (limit ${maxBodyBytes} bytes).`)
        req.resume()
        return
      }
      let body: unknown
      try {
        body = JSON.parse(await readBody(req, maxBodyBytes))
      } catch (error) {
        if (error instanceof TooLarge) {
          sendError(res, 413, -32600, `Request body too large (limit ${maxBodyBytes} bytes).`)
          return
        }
        sendError(
          res,
          400,
          -32700,
          `Parse error: ${error instanceof Error ? error.message : 'invalid JSON'}`,
        )
        return
      }
      await serve(req, res, body)
    } catch (error) {
      sendError(res, 500, -32603, error instanceof Error ? error.message : 'Internal error')
    }
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(options.port ?? 3000, host, () => {
      server.off('error', reject)
      resolve()
    })
  })
  const address = server.address() as AddressInfo
  const printable = address.family === 'IPv6' ? `[${address.address}]` : address.address
  return {
    url: `http://${printable}:${address.port}${path}`,
    host: address.address,
    port: address.port,
    close: async () => {
      await handler.close()
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
    },
  }
}
