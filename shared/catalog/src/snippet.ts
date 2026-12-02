export interface Snippet {
  /** The import lines the example needs, a blank line, then the body of `run`. */
  code: string
  /** Module specifiers, in source order. */
  imports: string[]
}

/** The helper every example imports; never part of a snippet. */
const INTERNAL = /^\.\.?\//

/**
 * Turn an example module's source into the snippet users see. Relies on the layout every
 * example follows (and Biome keeps): `  async run() {` … `  },` inside `defineExample({…})`.
 * Pure.
 */
export function extractSnippet(source: string): Snippet {
  const lines = source.split(/\r?\n/)
  const start = lines.findIndex((line) => /^ {2}(async )?run\(\) \{$/.test(line))
  const end = lines.findIndex((line, index) => index > start && line === '  },')
  if (start < 0 || end < 0) {
    throw new Error('No `run() { … }` block at two-space indentation was found.')
  }
  const body = lines
    .slice(start + 1, end)
    .map((line) => (line.startsWith('    ') ? line.slice(4) : line.trimStart()))
  while (body[0] === '') body.shift()
  while (body.at(-1) === '') body.pop()

  const header = source.slice(0, source.indexOf('export default'))
  const statements: string[] = []
  const imports: string[] = []
  // The first quoted string of an import statement is its module specifier.
  for (const match of header.matchAll(/^import\b[^;]*?'([^']+)'/gm)) {
    const specifier = match[1] ?? ''
    if (INTERNAL.test(specifier)) continue
    statements.push(match[0])
    imports.push(specifier)
  }
  if (body.length === 0) throw new Error('The run() body is empty.')
  return { code: `${[...statements, '', ...body].join('\n')}\n`, imports }
}
