import type { ActionInput, ActionOptions, ActionVariant, DialogOptions, Dismissible } from './types'

/** Resolve the `dismissible` option into explicit booleans. Pure. */
export function resolveDismissible(
  option: DialogOptions['dismissible'],
  role: DialogOptions['role'],
): Required<Dismissible> {
  // An alertdialog demands an answer, so a stray backdrop click must not count as one.
  const defaults = { escape: true, outside: role !== 'alertdialog' }
  if (option === false) return { escape: false, outside: false }
  if (option === true || option === undefined) return defaults
  return { ...defaults, ...option }
}

/** Resolve an action option into a concrete button description, or `null` when absent. Pure. */
export function resolveAction(
  input: ActionInput | undefined,
  fallbackLabel: string | null,
  variant: ActionVariant,
): Required<ActionOptions> | null {
  if (input === false) return null
  if (input === undefined) return fallbackLabel === null ? null : { label: fallbackLabel, variant }
  if (typeof input === 'string') return { label: input, variant }
  return { label: input.label, variant: input.variant ?? variant }
}

/** Is a pointer position outside a box? Used for backdrop clicks. Pure. */
export function isOutside(
  box: { left: number; top: number; right: number; bottom: number },
  x: number,
  y: number,
): boolean {
  return x < box.left || x > box.right || y < box.top || y > box.bottom
}
