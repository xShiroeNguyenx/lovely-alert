import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { Client } from '@modelcontextprotocol/client'
import { RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildPreviewFromSources, PREVIEW_URI } from './preview.js'
import { createServer } from './server.js'
import { VERSION } from './version.js'

const run = promisify(execFile)
let client: Client

beforeAll(async () => {
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair()
  client = new Client({ name: 'test', version: '1.0.0' })
  await Promise.all([createServer().connect(serverSide), client.connect(clientSide)])
})

afterAll(async () => {
  await client.close()
})

type Result = Awaited<ReturnType<Client['callTool']>>
const call = (name: string, args: Record<string, unknown>): Promise<Result> =>
  client.callTool({ name, arguments: args })
const data = <T = Record<string, unknown>>(result: Result): T => {
  expect(result.isError ?? false, JSON.stringify(result.content)).toBe(false)
  return result.structuredContent as T
}
const text = (result: Result): string =>
  (result.content as { type: string; text?: string }[]).map((part) => part.text ?? '').join('\n')

describe('discovery', () => {
  it('reports its name and the version from package.json', () => {
    expect(client.getServerVersion()).toMatchObject({ name: 'lovely-alert', version: VERSION })
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('lists every tool with input and output schemas', async () => {
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'customize_theme',
      'generate_code',
      'get_api_reference',
      'get_example',
      'list_examples',
      'migrate_from_0x',
      'preview_alert',
      'search_examples',
      'validate_options',
    ])
    for (const tool of tools) {
      expect(tool.inputSchema.type, tool.name).toBe('object')
      expect(tool.outputSchema?.type, tool.name).toBe('object')
      expect(tool.description?.length, tool.name).toBeGreaterThan(20)
    }
    const preview = tools.find((tool) => tool.name === 'preview_alert')
    expect(preview?._meta).toMatchObject({ ui: { resourceUri: PREVIEW_URI } })
  })

  it('lists resources and prompts', async () => {
    const { resources } = await client.listResources()
    expect(resources.map((resource) => resource.uri).sort()).toEqual([
      'lovely-alert://catalog',
      'lovely-alert://docs/overview',
      'lovely-alert://reference',
      'lovely-alert://themes',
      PREVIEW_URI,
    ])
    const { prompts } = await client.listPrompts()
    expect(prompts.map((prompt) => prompt.name).sort()).toEqual([
      'confirm-destructive-action',
      'form-from-description',
      'migrate-0x-code',
    ])
  })
})

describe('resources', () => {
  const read = async (uri: string) =>
    (await client.readResource({ uri })).contents[0] as { mimeType?: string; text?: string }

  it('serves the docs, the reference, the catalog and the themes', async () => {
    expect((await read('lovely-alert://docs/overview')).text).toContain('# LovelyAlert')
    expect((await read('lovely-alert://reference')).text).toContain('| `onConfirm` |')
    const catalog = JSON.parse((await read('lovely-alert://catalog')).text ?? '{}') as {
      examples: unknown[]
    }
    expect(catalog.examples.length).toBeGreaterThanOrEqual(30)
    const themes = await read('lovely-alert://themes')
    expect(themes.mimeType).toBe('text/markdown')
    expect(themes.text).toContain('`glass`')
    expect(themes.text).toContain('`toastWidth`')
  })

  it('serves the preview as an MCP App with the bundle and the bridge inlined', async () => {
    const preview = await read(PREVIEW_URI)
    expect(preview.mimeType).toBe(RESOURCE_MIME_TYPE)
    expect(RESOURCE_MIME_TYPE).toBe('text/html;profile=mcp-app')
    const html = preview.text ?? ''
    expect(html).toMatch(/^<!doctype html>/)
    expect(html).toContain('var LovelyAlert=')
    expect(html).toContain('const ExtApps = {')
    expect(html).toContain('new ExtApps.App(')
    // Self-contained: nothing is loaded from the network.
    expect(html).not.toMatch(/<script[^>]+src=/)
    expect(html).not.toMatch(/<link[^>]+href=/)
    // Both inline scripts must be valid JavaScript, in the served file and freshly assembled
    // from the current sources (dist/preview.html may predate a source change).
    expect(html).toBe(buildPreviewFromSources(VERSION))
    const scripts = [...html.matchAll(/<script( type="module")?>([\s\S]*?)<\/script>/g)]
    expect(scripts).toHaveLength(2)
    const dir = await mkdtemp(join(tmpdir(), 'lovely-preview-'))
    try {
      for (const [index, match] of scripts.entries()) {
        const file = join(dir, `script-${index}.${match[1] ? 'mjs' : 'cjs'}`)
        await writeFile(file, match[2] ?? '')
        await run(process.execPath, ['--check', file])
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('tools', () => {
  it('list_examples, with and without a category', async () => {
    const all = data<{ examples: { id: string }[]; categories: { id: string; count: number }[] }>(
      await call('list_examples', {}),
    )
    expect(all.examples.length).toBeGreaterThanOrEqual(30)
    expect(all.categories.every((category) => category.count > 0)).toBe(true)
    const toasts = data<{ examples: { category: string }[] }>(
      await call('list_examples', { category: 'toast' }),
    )
    expect(toasts.examples.length).toBeGreaterThan(3)
    expect(toasts.examples.every((example) => example.category === 'toast')).toBe(true)
    expect((await call('list_examples', { category: 'nope' })).isError).toBe(true)
  })

  it('get_example returns the snippet, per framework, and suggests ids', async () => {
    const vanilla = data<{ example: { code: string; imports: string[] } }>(
      await call('get_example', { id: 'inputs-otp' }),
    )
    expect(vanilla.example.code).toContain("from 'lovely-alert'")
    expect(vanilla.example.code).toContain("from 'lovely-alert/inputs'")
    const react = data<{ example: { code: string; imports: string[] } }>(
      await call('get_example', { id: 'inputs-otp', framework: 'react' }),
    )
    expect(react.example.code).toContain("from '@lovely-alert/react'")
    expect(react.example.code).toContain("from 'lovely-alert/inputs'")
    expect(react.example.imports).toEqual(['@lovely-alert/react', 'lovely-alert/inputs'])
    const missing = await call('get_example', { id: 'toast-promis' })
    expect(missing.isError).toBe(true)
    expect(text(missing)).toContain('Did you mean "toast-promise"?')
    expect((await call('get_example', {})).isError).toBe(true)
  })

  it('search_examples ranks and limits', async () => {
    const found = data<{ results: { id: string; code: string }[] }>(
      await call('search_examples', { query: 'delete confirmation', limit: 3 }),
    )
    expect(found.results[0]?.id).toBe('confirm-destructive')
    expect(found.results.length).toBeLessThanOrEqual(3)
    expect(found.results[0]?.code).toContain('confirm(')
    expect(
      data<{ results: unknown[] }>(await call('search_examples', { query: 'qwertyuiop' })).results,
    ).toEqual([])
    expect((await call('search_examples', { query: '' })).isError).toBe(true)
  })

  it('get_api_reference for one topic and for all', async () => {
    const toast = data<{
      topics: { id: string; sections: { options: { name: string }[] }[] }[]
      markdown: string
    }>(await call('get_api_reference', { topic: 'toast' }))
    expect(toast.topics).toHaveLength(1)
    expect(toast.topics[0]?.sections[0]?.options.map((option) => option.name)).toContain('duration')
    expect(toast.markdown).toContain('toast.promise')
    const all = data<{ topics: unknown[] }>(await call('get_api_reference', { topic: 'all' }))
    expect(all.topics.length).toBe(11)
    expect((await call('get_api_reference', { topic: 'nope' })).isError).toBe(true)
  })

  it('validate_options catches nested mistakes and suggests names', async () => {
    const ok = data<{ valid: boolean }>(
      await call('validate_options', { kind: 'dialog', options: { title: 'Hi', tone: 'success' } }),
    )
    expect(ok.valid).toBe(true)
    const bad = await call('validate_options', {
      kind: 'form',
      options: {
        titel: 'Sign up',
        fields: {
          email: { type: 'emial', required: 'yes' },
          plan: { type: 'radio', options: [{ value: 'pro', lable: 'Pro' }] },
        },
      },
    })
    const result = data<{
      valid: boolean
      issues: { path: string; suggestion?: string; message: string }[]
    }>(bad)
    expect(result.valid).toBe(false)
    const byPath = Object.fromEntries(result.issues.map((issue) => [issue.path, issue]))
    expect(byPath.titel?.suggestion).toBe('title')
    expect(byPath['fields.email.type']?.suggestion).toBe('email')
    expect(byPath['fields.plan.options[0].lable']?.suggestion).toBe('label')
    expect(text(bad)).toContain('Did you mean "title"?')
    const nestedType = data<{ issues: { path: string; message: string }[] }>(
      await call('validate_options', {
        kind: 'form',
        options: { fields: { age: { type: 'number', min: '1' } } },
      }),
    )
    expect(nestedType.issues[0]).toMatchObject({ path: 'fields.age.min' })
    expect((await call('validate_options', { kind: 'modal', options: {} })).isError).toBe(true)
    expect((await call('validate_options', { kind: 'dialog', options: 'x' })).isError).toBe(true)
  })

  it('generate_code and preview_alert return code and a preview call', async () => {
    const generated = data<{ code: string; preview: { call: string }; language: string }>(
      await call('generate_code', {
        kind: 'form',
        framework: 'vue',
        title: 'Invite',
        fields: [{ name: 'email', type: 'email' }],
      }),
    )
    expect(generated.language).toBe('vue')
    expect(generated.code).toContain("from '@lovely-alert/vue'")
    expect(generated.preview.call).toBe('form')
    const preview = await call('preview_alert', { kind: 'toast', title: 'Saved', tone: 'success' })
    expect(data<{ preview: { call: string; args: unknown[] } }>(preview).preview).toEqual({
      call: 'toast.success',
      args: ['Saved', {}],
    })
    expect(text(preview)).toContain("toast.success('Saved')")
    expect((await call('generate_code', { kind: 'modal', title: 'x' })).isError).toBe(true)
    expect((await call('generate_code', { kind: 'form' })).isError).toBe(true)
  })

  it('customize_theme returns the core CSS and rejects unsafe values', async () => {
    const theme = data<{ css: string; usage: string }>(
      await call('customize_theme', {
        tokens: { accent: { light: '#6d28d9', dark: '#a78bfa' }, radius: '16px' },
        name: 'violet',
      }),
    )
    expect(theme.css).toContain('[data-la-skin="violet"]')
    expect(theme.css).toContain('--la-accent: light-dark(#6d28d9, #a78bfa);')
    expect(theme.usage).toContain("configure({ skin: 'violet' })")
    const unsafe = await call('customize_theme', {
      tokens: { accent: 'red; } body { display: none' },
    })
    expect(unsafe.isError).toBe(true)
    const unknown = await call('customize_theme', { tokens: { primary: '#000' } })
    expect(unknown.isError).toBe(true)
    expect(text(unknown)).toContain('Did you mean "accent"?')
    expect(
      (await call('customize_theme', { tokens: { accent: '#000' }, name: 'Bad Name' })).isError,
    ).toBe(true)
  })

  it('migrate_from_0x converts code and explains the rest', async () => {
    const migrated = data<{ code: string; changes: string[]; notes: string[] }>(
      await call('migrate_from_0x', {
        code: "import { la } from 'lovely-alert'\nla.success('Saved')\nla.isVisible()",
      }),
    )
    expect(migrated.code).toContain("alert({ title: 'Saved', tone: 'success' })")
    expect(migrated.changes).toHaveLength(1)
    expect(migrated.notes.join(' ')).toContain('isVisible')
    expect((await call('migrate_from_0x', { code: '' })).isError).toBe(true)
  })
})

describe('prompts', () => {
  it('fill in their arguments', async () => {
    const prompt = await client.getPrompt({
      name: 'confirm-destructive-action',
      arguments: { action: 'delete the project', target: 'Q3 roadmap', framework: 'react' },
    })
    type Prompt = Awaited<ReturnType<Client['getPrompt']>>
    const first = (result: Prompt): string =>
      (result.messages[0]?.content as { text?: string } | undefined)?.text ?? ''
    expect(first(prompt)).toContain('delete the project (Q3 roadmap)')
    expect(first(prompt)).toContain('Framework: react')
    const form = await client.getPrompt({
      name: 'form-from-description',
      arguments: { description: 'a survey' },
    })
    expect(first(form)).toContain('a survey')
    const migrate = await client.getPrompt({
      name: 'migrate-0x-code',
      arguments: { code: "la.success('x')" },
    })
    expect(first(migrate)).toContain("la.success('x')")
  })
})
