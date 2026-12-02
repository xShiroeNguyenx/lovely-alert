import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { categories } from './define.js'
import { examples } from './examples/index.js'
import { searchExamples } from './search.js'
import { extractSnippet } from './snippet.js'

const run = promisify(execFile)
const folder = new URL('./examples/', import.meta.url)
const snippets = await Promise.all(
  examples.map(async (example) => ({
    example,
    ...extractSnippet(await readFile(new URL(`${example.id}.ts`, folder), 'utf8')),
  })),
)

/** Public API names, by the module that exports them. */
const API: Record<string, readonly string[]> = {
  'lovely-alert': [
    'alert',
    'confirm',
    'dialog',
    'toast',
    'form',
    'prompt',
    'steps',
    'html',
    'trusted',
    'configure',
    'defineTheme',
    'themeCss',
    'createLovely',
  ],
  'lovely-alert/inputs': ['otp', 'rating', 'tags'],
  'lovely-alert/effects': ['confetti', 'chime'],
}

describe('examples', () => {
  it('have unique kebab-case ids that match their file names', async () => {
    const ids = examples.map((example) => example.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    const files = (await readdir(folder))
      .filter((name) => name.endsWith('.ts') && name !== 'index.ts' && !name.includes('.test.'))
      .map((name) => name.replace(/\.ts$/, ''))
    expect(files.sort()).toEqual([...ids].sort())
  })

  it('cover every category, and only known ones', () => {
    const known = categories.map((category) => category.id)
    const used = new Set(examples.map((example) => example.category))
    for (const example of examples) expect(known).toContain(example.category)
    for (const id of known) expect(used, `category "${id}" has no example`).toContain(id)
  })

  it('have a title, a description and tags', () => {
    for (const example of examples) {
      expect(example.title.length).toBeGreaterThan(0)
      expect(example.description.length).toBeGreaterThan(10)
      expect(example.tags.length).toBeGreaterThan(0)
    }
  })
})

describe('snippets', () => {
  it('are non-empty and start with the imports they need', () => {
    for (const { example, code, imports } of snippets) {
      expect(imports.length, example.id).toBeGreaterThan(0)
      for (const specifier of imports) expect(code, example.id).toContain(`'${specifier}'`)
      expect(code.trim().split('\n').length, example.id).toBeGreaterThan(2)
      expect(code, example.id).not.toContain('defineExample')
      expect(code, example.id).not.toContain('../define')
    }
  })

  it('import every API they call, and call everything they import', () => {
    for (const { example, code } of snippets) {
      const [head, body] = splitHead(code)
      for (const [module, names] of Object.entries(API)) {
        for (const name of names) {
          const called = new RegExp(`(?<![.\\w'])${name}(\\(|\\.\\w)`).test(body)
          const imported = new RegExp(`[{,\\s]${name}[,\\s}]`).test(head)
          if (called)
            expect(imported, `${example.id} calls ${name} without importing it`).toBe(true)
          if (imported) {
            expect(head, `${example.id} imports ${name}`).toContain(`'${module}'`)
            expect(body, `${example.id} imports ${name} but never uses it`).toMatch(
              new RegExp(`\\b${name}\\b`),
            )
          }
        }
      }
    }
  })

  it('are valid module code once types are stripped', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'lovely-catalog-'))
    try {
      await Promise.all(
        snippets.map(async ({ example, code }) => {
          const file = join(dir, `${example.id}.mjs`)
          await writeFile(file, stripTypeScriptTypes(code))
          await run(process.execPath, ['--check', file]).catch((error: { stderr?: string }) => {
            throw new Error(`${example.id}: ${error.stderr ?? String(error)}`)
          })
        }),
      )
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }, 60_000)
})

/** Split a snippet into its import block and the rest. */
function splitHead(code: string): [string, string] {
  const index = code.indexOf('\n\n')
  return [code.slice(0, index), code.slice(index + 2)]
}

describe('extractSnippet', () => {
  it('dedents the run body and keeps the imports, minus the internal helper', () => {
    const source = [
      "import { alert } from 'lovely-alert'",
      "import { defineExample } from '../define.js'",
      '',
      'export default defineExample({',
      "  id: 'x',",
      '  async run() {',
      "    await alert('Hi')",
      '  },',
      '})',
    ].join('\n')
    expect(extractSnippet(source)).toEqual({
      code: "import { alert } from 'lovely-alert'\n\nawait alert('Hi')\n",
      imports: ['lovely-alert'],
    })
  })

  it('handles imports spread over several lines and side-effect imports', () => {
    const source = [
      "import 'lovely-alert/elements'",
      'import {',
      '  alert,',
      '  confirm,',
      "} from 'lovely-alert'",
      'export default defineExample({',
      '  run() {',
      "    void alert('x')",
      '  },',
      '})',
    ].join('\n')
    expect(extractSnippet(source).imports).toEqual(['lovely-alert/elements', 'lovely-alert'])
  })

  it('refuses a module without a run block', () => {
    expect(() => extractSnippet('export default {}')).toThrow(/run\(\)/)
  })
})

describe('searchExamples', () => {
  const top = (query: string): string | undefined =>
    searchExamples(
      snippets.map((s) => ({ ...s.example, code: s.code })),
      query,
    )[0]?.example.id

  it('ranks the obvious example first', () => {
    expect(top('delete confirmation')).toBe('confirm-destructive')
    expect(top('otp')).toBe('inputs-otp')
    expect(top('toast promise')).toBe('toast-promise')
    expect(top('zod schema')).toBe('form-schema')
    expect(top('bottom sheet')).toBe('dialog-sheet')
    expect(top('vietnamese')).toBe('locale-vi')
    expect(top('web component')).toBe('element-lovely-dialog')
  })

  it('weighs titles and tags above code', () => {
    const hits = searchExamples(
      snippets.map((s) => ({ ...s.example, code: s.code })),
      'confetti',
    )
    expect(hits[0]?.example.id).toBe('effects-celebrate')
    for (const [index, hit] of hits.entries()) {
      if (index > 0) expect(hit.score).toBeLessThanOrEqual(hits[index - 1]?.score ?? 0)
    }
  })

  it('returns nothing for an empty or unmatched query, and honours the limit', () => {
    expect(searchExamples(examples, '   ')).toEqual([])
    expect(searchExamples(examples, 'qwertyuiop')).toEqual([])
    expect(searchExamples(examples, 'toast', 2)).toHaveLength(2)
  })
})
