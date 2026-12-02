// Pure helpers for code shown or run on the site: framework import lines, playground import
// handling and share links.

export const FRAMEWORKS = ['vanilla', 'react', 'vue', 'svelte'] as const
export type Framework = (typeof FRAMEWORKS)[number]

export const FRAMEWORK_LABELS: Readonly<Record<Framework, string>> = {
  vanilla: 'Vanilla',
  react: 'React',
  vue: 'Vue',
  svelte: 'Svelte',
}

/**
 * The wrappers re-export everything from `lovely-alert`, so the calls stay the same and only the
 * main import changes. Subpaths (`lovely-alert/inputs`…) are imported as they are. Pure.
 */
export function forFramework(code: string, framework: Framework): string {
  if (framework === 'vanilla') return code
  return code.replace(/(from\s+)(['"])lovely-alert\2/g, `$1$2@lovely-alert/${framework}$2`)
}

export interface ImportBinding {
  /** Name in the module (`default`, `*` for a namespace, or the export name). */
  imported: string
  /** Name in the snippet. */
  local: string
}

export interface ImportDeclaration {
  source: string
  bindings: ImportBinding[]
}

export interface ParsedSnippet {
  /** The code with its import declarations removed (line count kept for error positions). */
  body: string
  imports: ImportDeclaration[]
}

const IMPORT_RE = /^[ \t]*import\s+(?:([^'";]*?)\s+from\s+)?(['"])([^'"\n]+)\2[ \t]*;?/gm

function parseClause(clause: string): ImportBinding[] {
  const bindings: ImportBinding[] = []
  let rest = clause.trim()
  if (/^type\s/.test(rest)) return bindings // `import type { … }` has no runtime value
  const named = rest.match(/\{([\s\S]*)\}/)
  if (named) {
    rest = rest.replace(named[0], '')
    for (const part of (named[1] ?? '').split(',')) {
      const spec = part.trim()
      if (!spec || /^type\s/.test(spec)) continue
      const [imported = '', local = imported] = spec.split(/\s+as\s+/).map((s) => s.trim())
      bindings.push({ imported, local })
    }
  }
  for (const part of rest.split(',')) {
    const spec = part.trim()
    if (!spec) continue
    const namespace = spec.match(/^\*\s+as\s+([\w$]+)$/)
    if (namespace?.[1]) bindings.push({ imported: '*', local: namespace[1] })
    else if (/^[\w$]+$/.test(spec)) bindings.push({ imported: 'default', local: spec })
  }
  return bindings
}

/**
 * Split a snippet into its static imports and the rest, so the rest can run inside an
 * AsyncFunction with the imported names passed in as parameters. Pure.
 */
export function parseSnippet(code: string): ParsedSnippet {
  const imports: ImportDeclaration[] = []
  const body = code.replace(IMPORT_RE, (match, clause: string | undefined, _q, source: string) => {
    imports.push({ source, bindings: clause ? parseClause(clause) : [] })
    // Keep the line count so error positions still point at the right line.
    return match.replace(/[^\n]/g, '')
  })
  return { body, imports }
}

/** UTF-8 safe base64url, for `#code=` share links. Pure. */
export function encodeShare(code: string): string {
  const bytes = new TextEncoder().encode(code)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** The inverse of `encodeShare`; `null` when the input is not valid base64url UTF-8. Pure. */
export function decodeShare(encoded: string): string | null {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

/** Read `code=` from a location hash (`#code=…`). Pure. */
export function codeFromHash(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get('code')
  return value ? decodeShare(value) : null
}

/** A readable one-line message for anything thrown. Pure. */
export function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  try {
    return `Thrown: ${typeof error === 'string' ? error : JSON.stringify(error)}`
  } catch {
    return `Thrown: ${String(error)}`
  }
}
