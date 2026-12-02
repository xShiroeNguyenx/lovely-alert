// Build-time access to the catalog: the examples (metadata + type-checked snippets) and the
// option reference all come from @lovely-alert/catalog, never from copies in the docs.
import { type CatalogEntry, type CategoryId, categories } from '@lovely-alert/catalog'
import catalog from '@lovely-alert/catalog/catalog.json'

export const entries: readonly CatalogEntry[] = (catalog as { examples: CatalogEntry[] }).examples
export const catalogVersion: string = (catalog as { version: string }).version

export function entry(id: string): CatalogEntry {
  const found = entries.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`Unknown catalog example "${id}" (used in the docs).`)
  return found
}

export const groups = categories
  .map((category) => ({
    ...category,
    examples: entries.filter((example) => example.category === (category.id as CategoryId)),
  }))
  .filter((group) => group.examples.length > 0)
