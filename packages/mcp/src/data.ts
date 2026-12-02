import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Catalog, CatalogEntry } from '@lovely-alert/catalog'

const require = createRequire(import.meta.url)

let cached: Catalog | undefined

/** The examples with their snippets, from @lovely-alert/catalog/catalog.json (built). */
export function loadCatalog(): Catalog {
  if (!cached) {
    const path = require.resolve('@lovely-alert/catalog/catalog.json')
    cached = JSON.parse(readFileSync(path, 'utf8')) as Catalog
  }
  return cached
}

export const catalogExamples = (): CatalogEntry[] => loadCatalog().examples

/** The core framework package for a framework, used to rewrite snippet imports. */
export function forFramework(
  code: string,
  framework: 'vanilla' | 'react' | 'vue' | 'svelte',
): string {
  if (framework === 'vanilla') return code
  // Only the main entry moves; subpaths (inputs, effects, elements, locales) stay on the core.
  return code.replace(/from 'lovely-alert'/g, `from '@lovely-alert/${framework}'`)
}
