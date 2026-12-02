import {
  fieldTypes,
  type OptionDocs,
  type OptionKind,
  VALIDATION_KINDS,
  type ValidationKind,
} from './reference.js'

export interface ValidationIssue {
  /** Where the problem is, e.g. `fields.email.type`. Empty for the root. */
  path: string
  severity: 'error' | 'warning'
  message: string
  /** A likely fix: the option name or value that was probably meant. */
  suggestion?: string
}

export interface ValidationResult {
  /** `true` when there are no errors (warnings are allowed). */
  valid: boolean
  issues: ValidationIssue[]
}

/**
 * Names people reach for from other libraries (and LovelyAlert 0.x), mapped to what they are
 * called here. The first target that exists in the options being checked wins.
 */
const ALIASES: Readonly<Record<string, readonly string[]>> = {
  text: ['description', 'onSurface'],
  message: ['description'],
  html: ['description', 'body'],
  content: ['body', 'description'],
  footer: ['body'],
  type: ['tone'],
  icon: ['tone'],
  variant: ['tone'],
  confirmText: ['confirm'],
  confirmButtonText: ['confirm'],
  okText: ['confirm'],
  showConfirmButton: ['confirm'],
  cancelText: ['cancel'],
  cancelButtonText: ['cancel'],
  showCancelButton: ['cancel'],
  denyText: ['deny'],
  denyButtonText: ['deny'],
  showDenyButton: ['deny'],
  showCloseButton: ['closeButton'],
  allowOutsideClick: ['dismissible'],
  allowEscapeKey: ['dismissible'],
  closeOnBackdrop: ['dismissible'],
  preConfirm: ['onConfirm', 'onSubmit'],
  preDeny: ['onDeny'],
  didOpen: ['onOpen'],
  willOpen: ['onOpen'],
  didClose: ['onClose', 'onDismiss'],
  willClose: ['onClose', 'onDismiss'],
  customClass: ['class'],
  className: ['class'],
  timer: ['duration'],
  timeout: ['timer', 'duration'],
  duration: ['timer'],
  mode: ['theme'],
  colorScheme: ['theme'],
  inputPlaceholder: ['placeholder'],
  inputValue: ['value'],
  inputLabel: ['label'],
  defaultValue: ['value'],
  inputs: ['fields'],
  primary: ['accent'],
  color: ['accent'],
  background: ['surface', 'toastBg'],
  bg: ['surface', 'toastBg'],
  borderRadius: ['radius'],
  fontFamily: ['font'],
  limit: ['max'],
  maxToasts: ['max'],
  language: ['locale'],
  lang: ['locale'],
  container: ['target'],
}

/** Edit distance where swapping two neighbouring letters counts as one edit ("titel"). Pure. */
function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  const at = (i: number, j: number): number => rows[i]?.[j] ?? 0
  for (let i = 1; i <= a.length; i++) {
    const row = rows[i] ?? []
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1)
      }
      row[j] = best
    }
  }
  return at(a.length, b.length)
}

/** The candidate `name` most likely meant, or undefined when nothing is close. Pure. */
export function didYouMean(name: string, candidates: readonly string[]): string | undefined {
  for (const target of ALIASES[name] ?? []) if (candidates.includes(target)) return target
  const lower = name.toLowerCase()
  const exact = candidates.find((candidate) => candidate.toLowerCase() === lower)
  if (exact) return exact
  let best: string | undefined
  let bestScore = Number.POSITIVE_INFINITY
  for (const candidate of candidates) {
    const score = distance(lower, candidate.toLowerCase())
    if (score < bestScore) {
      best = candidate
      bestScore = score
    }
  }
  const allowed = Math.max(1, Math.floor(name.length / 3))
  if (best !== undefined && bestScore <= allowed) return best
  const containing = candidates.find(
    (candidate) =>
      candidate.length >= 3 &&
      (lower.includes(candidate.toLowerCase()) || candidate.toLowerCase().includes(lower)),
  )
  return lower.length >= 3 ? containing : undefined
}

/** A short human description of what a kind accepts. Pure. */
export function describeKind(kind: OptionKind): string {
  switch (kind.kind) {
    case 'enum':
      return `one of ${kind.values.map((value) => JSON.stringify(value)).join(', ')}`
    case 'content':
      return 'content (a string or number; markup via html() in code)'
    case 'function':
      return 'a function (code only)'
    case 'runtime':
      return 'a runtime object (code only)'
    case 'object':
      return 'an object'
    case 'record':
      return `an object of ${describeKind(kind.values)}`
    case 'array':
      return `an array of ${describeKind(kind.items)}`
    case 'union':
      return kind.of.map(describeKind).join(' or ')
    case 'field':
      return 'a form field object'
    case 'any':
      return 'anything'
    default:
      return `a ${kind.kind}`
  }
}

const typeOf = (value: unknown): string =>
  value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const join = (path: string, key: string | number): string =>
  typeof key === 'number' ? `${path}[${key}]` : path ? `${path}.${key}` : key

function checkObject(
  docs: OptionDocs,
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  if (!isPlainObject(value)) {
    issues.push({ path, severity: 'error', message: `Expected an object, got ${typeOf(value)}.` })
    return
  }
  const known = Object.keys(docs)
  for (const [key, entry] of Object.entries(value)) {
    const doc = docs[key]
    if (!doc) {
      const suggestion = didYouMean(key, known)
      issues.push({
        path: join(path, key),
        severity: 'error',
        message: suggestion
          ? `Unknown option "${key}". Did you mean "${suggestion}"?`
          : `Unknown option "${key}". Known options: ${known.join(', ')}.`,
        ...(suggestion ? { suggestion } : {}),
      })
      continue
    }
    if (entry === undefined) continue
    checkKind(doc.kind, entry, join(path, key), issues)
  }
  for (const [key, doc] of Object.entries(docs)) {
    if (doc.required && value[key] === undefined) {
      issues.push({
        path: join(path, key),
        severity: 'error',
        message: `Missing required option "${key}" (${doc.type}).`,
      })
    }
  }
}

function checkField(value: unknown, path: string, issues: ValidationIssue[]): void {
  if (!isPlainObject(value)) {
    issues.push({
      path,
      severity: 'error',
      message: `Expected a field object, got ${typeOf(value)}.`,
    })
    return
  }
  const type = value.type ?? 'text'
  const docs = typeof type === 'string' ? fieldTypes[type] : undefined
  if (!docs) {
    const known = Object.keys(fieldTypes)
    const suggestion = typeof type === 'string' ? didYouMean(type, known) : undefined
    issues.push({
      path: join(path, 'type'),
      severity: 'error',
      message: `Unknown field type ${JSON.stringify(type)}.${suggestion ? ` Did you mean "${suggestion}"?` : ''} Known types: ${known.join(', ')}.`,
      ...(suggestion ? { suggestion } : {}),
    })
    return
  }
  checkObject(docs, value, path, issues)
}

/** Whether `value` matches `kind` without errors. */
function matches(kind: OptionKind, value: unknown, path: string): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  checkKind(kind, value, path, issues)
  return issues
}

/** Which members of a union are worth reporting on for this value's basic type. */
function sameShape(kind: OptionKind, value: unknown): boolean {
  const type = typeOf(value)
  switch (kind.kind) {
    case 'object':
    case 'record':
    case 'field':
      return type === 'object'
    case 'array':
      return type === 'array'
    case 'enum':
      return kind.values.some((option) => typeOf(option) === type)
    case 'content':
      return type === 'string' || type === 'number'
    default:
      return kind.kind === type
  }
}

function checkKind(
  kind: OptionKind,
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const mismatch = (): void => {
    issues.push({
      path,
      severity: 'error',
      message: `Expected ${describeKind(kind)}, got ${typeOf(value)}${
        typeof value === 'string' ? ` "${value}"` : ''
      }.`,
    })
  }
  switch (kind.kind) {
    case 'any':
      return
    case 'string':
      if (typeof value !== 'string') mismatch()
      return
    case 'number':
      if (typeof value !== 'number' || Number.isNaN(value)) mismatch()
      return
    case 'boolean':
      if (typeof value !== 'boolean') mismatch()
      return
    case 'content':
      if (typeof value === 'string' || typeof value === 'number') return
      issues.push({
        path,
        severity: 'error',
        message: `Expected content (a string or number), got ${typeOf(value)}. Markup, nodes and render functions are written in code: html('…'), trusted('…') or (slot) => {…}.`,
      })
      return
    case 'enum': {
      if (kind.values.includes(value as string)) return
      const strings = kind.values.filter((option): option is string => typeof option === 'string')
      const suggestion = typeof value === 'string' ? didYouMean(value, strings) : undefined
      issues.push({
        path,
        severity: 'error',
        message: `Invalid value ${JSON.stringify(value)}: expected ${describeKind(kind)}.${
          suggestion ? ` Did you mean "${suggestion}"?` : ''
        }`,
        ...(suggestion ? { suggestion } : {}),
      })
      return
    }
    case 'function':
      if (typeof value === 'string') {
        issues.push({
          path,
          severity: 'warning',
          message: 'Functions cannot be passed as JSON; this string is treated as source code.',
        })
        return
      }
      mismatch()
      return
    case 'runtime':
      issues.push({
        path,
        severity: 'warning',
        message:
          'This option takes a live object (an element, event, signal or schema) and can only be set in code.',
      })
      return
    case 'object':
      checkObject(kind.fields, value, path, issues)
      return
    case 'record':
      if (!isPlainObject(value)) {
        mismatch()
        return
      }
      for (const [key, entry] of Object.entries(value))
        checkKind(kind.values, entry, join(path, key), issues)
      return
    case 'array':
      if (!Array.isArray(value)) {
        mismatch()
        return
      }
      value.forEach((entry, index) => {
        checkKind(kind.items, entry, join(path, index), issues)
      })
      return
    case 'field':
      checkField(value, path, issues)
      return
    case 'union': {
      const attempts = kind.of.map((member) => ({ member, issues: matches(member, value, path) }))
      const clean = attempts.find(
        (attempt) => !attempt.issues.some((issue) => issue.severity === 'error'),
      )
      if (clean) {
        issues.push(...clean.issues)
        return
      }
      // Report the member with the same basic shape (an object for an object…), so nested
      // mistakes are pointed at precisely instead of "expected X or Y".
      const shaped = attempts.filter((attempt) => sameShape(attempt.member, value))
      if (shaped.length === 1 && shaped[0]) {
        issues.push(...shaped[0].issues)
        return
      }
      mismatch()
      return
    }
  }
}

/** Check options against a set of option docs. Pure. */
export function validateAgainst(docs: OptionDocs, value: unknown): ValidationResult {
  const issues: ValidationIssue[] = []
  checkObject(docs, value, '', issues)
  return { valid: !issues.some((issue) => issue.severity === 'error'), issues }
}

/**
 * Check the options of `dialog()`, `toast()`, `form()`, `prompt()`, `configure()` or
 * `defineTheme()` given as JSON. Unknown names get a did-you-mean suggestion. Pure.
 */
export function validateOptions(kind: ValidationKind, value: unknown): ValidationResult {
  const result = validateAgainst(VALIDATION_KINDS[kind], value)
  if (kind === 'theme' && isPlainObject(value)) {
    // Same rule as the core's themeCss(): values end up in a stylesheet.
    for (const [name, raw] of Object.entries(value)) {
      const parts = isPlainObject(raw) ? Object.entries(raw) : [['', raw] as const]
      for (const [scheme, part] of parts) {
        if (typeof part !== 'string') continue
        const path = scheme ? `${name}.${scheme}` : name
        if (!part.trim()) {
          result.issues.push({ path, severity: 'error', message: 'A theme value cannot be empty.' })
        } else if (/[;{}<>\\]|\/\*|\*\//.test(part)) {
          result.issues.push({
            path,
            severity: 'error',
            message: 'Theme values cannot contain ; { } < > \\ or comments.',
          })
        }
      }
    }
    result.valid = !result.issues.some((issue) => issue.severity === 'error')
  }
  return result
}
