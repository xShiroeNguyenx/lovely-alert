import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { originAllowed, type RunningHttpServer, startHttpServer } from './http.js'
import { VERSION } from './version.js'

let server: RunningHttpServer

beforeAll(async () => {
  server = await startHttpServer({ port: 0, maxBodyBytes: 64 * 1024 })
})

afterAll(async () => {
  await server.close()
})

const INITIALIZE = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'test', version: '1.0.0' },
  },
}

const post = (body: string, headers: Record<string, string> = {}) =>
  fetch(server.url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...headers,
    },
    body,
  })

/** A JSON-RPC message from a JSON or an SSE response. */
async function message(response: Response): Promise<Record<string, unknown>> {
  const body = await response.text()
  if (response.headers.get('content-type')?.includes('text/event-stream')) {
    const data = body
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .find((line) => line.startsWith('{'))
    return JSON.parse(data ?? '{}') as Record<string, unknown>
  }
  return JSON.parse(body) as Record<string, unknown>
}

describe('HTTP transport', () => {
  it('binds 127.0.0.1 on the port it was given (0 = any free port)', () => {
    expect(server.host).toBe('127.0.0.1')
    expect(server.port).toBeGreaterThan(0)
    expect(server.url).toBe(`http://127.0.0.1:${server.port}/mcp`)
  })

  it('answers initialize', async () => {
    const response = await post(JSON.stringify(INITIALIZE))
    expect(response.status).toBe(200)
    const reply = await message(response)
    expect(reply).toMatchObject({
      jsonrpc: '2.0',
      id: 1,
      result: { serverInfo: { name: 'lovely-alert', version: VERSION } },
    })
  })

  it('serves a real client end to end', async () => {
    const client = new Client({ name: 'http-test', version: '1.0.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(server.url)))
    try {
      const { tools } = await client.listTools()
      expect(tools.length).toBe(9)
      const result = await client.callTool({ name: 'search_examples', arguments: { query: 'otp' } })
      expect((result.structuredContent as { results: { id: string }[] }).results[0]?.id).toBe(
        'inputs-otp',
      )
    } finally {
      await client.close()
    }
  })

  it('accepts localhost origins and rejects others', async () => {
    const local = await post(JSON.stringify(INITIALIZE), { origin: `http://localhost:5173` })
    expect(local.status).toBe(200)
    await local.body?.cancel()
    const evil = await post(JSON.stringify(INITIALIZE), { origin: 'https://evil.example.com' })
    expect(evil.status).toBe(403)
    expect(await evil.json()).toMatchObject({ jsonrpc: '2.0', error: { code: -32000 } })
  })

  it('rejects a Host header that is not loopback (DNS rebinding)', async () => {
    const { request } = await import('node:http')
    const status = await new Promise<number>((resolve, reject) => {
      const req = request(
        {
          host: '127.0.0.1',
          port: server.port,
          path: '/mcp',
          method: 'POST',
          headers: { host: 'attacker.example.com', 'content-type': 'application/json' },
        },
        (res) => {
          res.resume()
          resolve(res.statusCode ?? 0)
        },
      )
      req.on('error', reject)
      req.end(JSON.stringify(INITIALIZE))
    })
    expect(status).toBe(403)
  })

  it('rejects an oversized body with 413', async () => {
    const huge = JSON.stringify({
      ...INITIALIZE,
      params: { ...INITIALIZE.params, padding: 'x'.repeat(70 * 1024) },
    })
    const response = await post(huge)
    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ error: { code: -32600 } })
  })

  it('answers malformed JSON with a JSON-RPC parse error', async () => {
    const response = await post('{"jsonrpc": "2.0", "id": 1, "method": ')
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700 },
    })
  })

  it('answers other paths with 404', async () => {
    const response = await fetch(server.url.replace('/mcp', '/other'), {
      method: 'POST',
      body: '{}',
    })
    expect(response.status).toBe(404)
  })

  it('can allow extra origins explicitly', async () => {
    const extra = await startHttpServer({ port: 0, allowOrigins: ['https://app.example.com'] })
    try {
      const allowed = await fetch(extra.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          origin: 'https://app.example.com',
        },
        body: JSON.stringify(INITIALIZE),
      })
      expect(allowed.status).toBe(200)
      await allowed.body?.cancel()
    } finally {
      await extra.close()
    }
  })
})

describe('originAllowed', () => {
  it('allows no origin, loopback origins and listed ones only', () => {
    expect(originAllowed(undefined)).toBe(true)
    expect(originAllowed('http://127.0.0.1:3000')).toBe(true)
    expect(originAllowed('http://[::1]:3000')).toBe(true)
    expect(originAllowed('https://example.com')).toBe(false)
    expect(originAllowed('https://example.com', ['https://example.com'])).toBe(true)
    expect(originAllowed('https://example.net', ['*'])).toBe(true)
    expect(originAllowed('not a url')).toBe(false)
  })
})
