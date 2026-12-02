import type { FormErrors, StandardIssue } from './types'

/** Errors split into the ones that belong to a field and the ones for the whole form. */
export interface SortedErrors {
  fields: Record<string, string>
  form: string[]
}

const keyOf = (segment: PropertyKey | { readonly key: PropertyKey }): string =>
  String(typeof segment === 'object' && segment !== null ? segment.key : segment)

/**
 * Sort Standard Schema issues by the field they point at (the first path segment).
 * The first issue per field wins; anything not about a known field is a form error. Pure.
 */
export function sortIssues(
  issues: readonly StandardIssue[],
  names: readonly string[],
): SortedErrors {
  const sorted: SortedErrors = { fields: {}, form: [] }
  for (const issue of issues) {
    const first = issue.path?.[0]
    const key = first === undefined ? undefined : keyOf(first)
    if (key !== undefined && names.includes(key)) sorted.fields[key] ??= issue.message
    else sorted.form.push(issue.message)
  }
  return sorted
}

/** Sort whatever a form-level `validate` returned. Pure. */
export function sortReturned(
  returned: FormErrors | undefined | null | boolean,
  names: readonly string[],
): SortedErrors {
  const sorted: SortedErrors = { fields: {}, form: [] }
  if (typeof returned === 'string') {
    if (returned) sorted.form.push(returned)
  } else if (typeof returned === 'object' && returned !== null) {
    for (const [key, message] of Object.entries(returned)) {
      if (!message) continue
      if (names.includes(key)) sorted.fields[key] = message
      else sorted.form.push(message)
    }
  }
  return sorted
}

/** The first field (in form order) that has an error. Pure. */
export function firstInvalid(
  names: readonly string[],
  errors: Readonly<Record<string, string>>,
): string | undefined {
  return names.find((name) => errors[name])
}
