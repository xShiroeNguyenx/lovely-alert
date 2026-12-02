import type { CatalogEntry, CategoryId, ExampleMeta } from './define.js'

export interface SearchHit<E> {
  example: E
  score: number
}

/** Lowercase words of a query, without noise words. Pure. */
export function tokenize(query: string): string[] {
  const stop = new Set([
    'a',
    'an',
    'the',
    'with',
    'and',
    'or',
    'to',
    'of',
    'in',
    'how',
    'show',
    'me',
  ])
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}<>-]+/u)
    .filter((word) => word.length > 0 && !stop.has(word))
}

type Searchable = ExampleMeta & Partial<Pick<CatalogEntry, 'code'>>

function scoreOf(entry: Searchable, words: readonly string[], phrase: string): number {
  const id = entry.id.toLowerCase()
  const title = entry.title.toLowerCase()
  const description = entry.description.toLowerCase()
  const tags = entry.tags.map((tag) => tag.toLowerCase())
  const code = entry.code?.toLowerCase() ?? ''
  let score = 0
  if (phrase && title.includes(phrase)) score += 6
  if (phrase && tags.includes(phrase)) score += 6
  for (const word of words) {
    let best = 0
    if (id === word) best = Math.max(best, 12)
    else if (id.split('-').includes(word)) best = Math.max(best, 8)
    else if (id.includes(word)) best = Math.max(best, 5)
    if (new RegExp(`(^|\\W)${escapeRegExp(word)}`).test(title)) best = Math.max(best, 8)
    else if (title.includes(word)) best = Math.max(best, 5)
    if (tags.includes(word)) best = Math.max(best, 7)
    // "confirmation" finds the `confirm` tag, "toasts" the `toast` tag.
    else if (tags.some((tag) => tag.length >= 4 && word.startsWith(tag))) best = Math.max(best, 5)
    else if (tags.some((tag) => tag.includes(word))) best = Math.max(best, 4)
    if (description.includes(word)) best = Math.max(best, 3)
    if (code.includes(word)) best = Math.max(best, 1)
    score += best
  }
  return score
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Rank examples for a free-text query: title and tags weigh most, then id and description, then
 * the code. Examples matching nothing are left out; ties keep catalog order. Pure.
 */
export function searchExamples<E extends Searchable>(
  examples: readonly E[],
  query: string,
  limit = 10,
): SearchHit<E>[] {
  const words = tokenize(query)
  if (words.length === 0) return []
  const phrase = words.join(' ')
  return examples
    .map((example, index) => ({ example, score: scoreOf(example, words, phrase), index }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, Math.max(0, limit))
    .map(({ example, score }) => ({ example, score }))
}

/** One example by id. Pure. */
export function getExample<E extends ExampleMeta>(
  examples: readonly E[],
  id: string,
): E | undefined {
  return examples.find((example) => example.id === id)
}

/** Examples of one category (or all). Pure. */
export function listExamples<E extends ExampleMeta>(
  examples: readonly E[],
  category?: CategoryId,
): E[] {
  return category ? examples.filter((example) => example.category === category) : [...examples]
}
