/** Source text that is printed as-is (a function, a call…) instead of as a value. */
export class Code {
  readonly source: string
  constructor(source: string) {
    this.source = source
  }
}

export const code = (source: string): Code => new Code(source)

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

/** A single-quoted JavaScript string literal. Pure. */
export function quote(text: string): string {
  return `'${text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    // String arguments, not regex literals: a compiler may emit these characters raw, and a raw
    // line separator ends a regex literal.
    .replaceAll(' ', '\\u2028')
    .replaceAll(' ', '\\u2029')}'`
}

export const propertyKey = (key: string): string => (IDENTIFIER.test(key) ? key : quote(key))

/**
 * Print a value as JavaScript source in the repo's style (single quotes, trailing commas,
 * short objects on one line). User text only ever ends up inside string literals. Pure.
 */
export function literal(value: unknown, indent = 0, width = 80): string {
  // Continuation lines of code follow the indentation of the line it starts on.
  if (value instanceof Code) return value.source.replace(/\n/g, `\n${' '.repeat(indent)}`)
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (typeof value === 'string') return quote(value)
  if (typeof value === 'number') {
    if (value === Number.POSITIVE_INFINITY) return 'Infinity'
    return Number.isFinite(value) ? String(value) : 'NaN'
  }
  if (typeof value === 'boolean') return String(value)
  const pad = ' '.repeat(indent + 2)
  const close = ' '.repeat(indent)
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    const items = value.map((item) => literal(item, indent + 2, width))
    const flat = `[${items.join(', ')}]`
    if (flat.length + indent <= width && !flat.includes('\n')) return flat
    return `[\n${items.map((item) => `${pad}${item},`).join('\n')}\n${close}]`
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([, entry]) => entry !== undefined,
    )
    if (entries.length === 0) return '{}'
    const items = entries.map(
      ([key, entry]) => `${propertyKey(key)}: ${literal(entry, indent + 2, width)}`,
    )
    const flat = `{ ${items.join(', ')} }`
    if (flat.length + indent <= width && !flat.includes('\n')) return flat
    return `{\n${items.map((item) => `${pad}${item},`).join('\n')}\n${close}}`
  }
  return 'undefined'
}

/** Indent every non-empty line. Pure. */
export const indentLines = (text: string, by: number): string =>
  text
    .split('\n')
    .map((line) => (line ? ' '.repeat(by) + line : line))
    .join('\n')
