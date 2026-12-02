// Writes dist/catalog.json: every example's metadata plus its snippet (imports + run body).
// Runs after `tsc -p tsconfig.build.json`, with Node's type stripping:
//   node scripts/build-catalog.ts
import { readFile, writeFile } from 'node:fs/promises'
import type { Catalog, CatalogEntry, Example } from '../src/index.ts'
import type { extractSnippet as ExtractSnippet } from '../src/snippet.ts'

const root = new URL('../', import.meta.url)
const load = async <T>(path: string): Promise<T> => (await import(new URL(path, root).href)) as T

const { examples } = await load<{ examples: readonly Example[] }>('dist/examples/index.js')
const { extractSnippet } = await load<{ extractSnippet: typeof ExtractSnippet }>('dist/snippet.js')
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8')) as { version: string }

const entries: CatalogEntry[] = []
for (const example of examples) {
  const file = new URL(`src/examples/${example.id}.ts`, root)
  const source = await readFile(file, 'utf8').catch(() => {
    throw new Error(`Example "${example.id}" must live in src/examples/${example.id}.ts`)
  })
  const { code, imports } = extractSnippet(source)
  const { id, title, description, category, tags } = example
  entries.push({ id, title, description, category, tags: [...tags], code, imports })
}

const catalog: Catalog = { version: pkg.version, examples: entries }
await writeFile(new URL('dist/catalog.json', root), `${JSON.stringify(catalog, null, 2)}\n`)
console.log(`catalog.json: ${entries.length} examples`)
