import { type Content, isMarkup } from '../content'
import { messages, type Scope } from '../scope'
import { openDialog } from './controller'
import type { DialogOptions } from './types'

/** Options for `alert()`: a dialog with a single acknowledging action. */
export type AlertOptions = Omit<DialogOptions<void>, 'deny' | 'cancel' | 'onConfirm'>
/** Options for `confirm()`: resolves `true` only when the confirm action is taken. */
export type ConfirmOptions = Omit<DialogOptions<unknown>, 'deny'>

/** Tell an options object apart from content (a string, a Node, markup or a render function). */
function isOptions<O extends object>(input: unknown): input is O {
  return (
    typeof input === 'object' &&
    input !== null &&
    !isMarkup(input) &&
    Object.getPrototypeOf(input) === Object.prototype
  )
}

function normalize<O extends object>(input: Content | O, description: Content | undefined): O {
  return isOptions<O>(input) ? input : ({ title: input, description } as O)
}

export async function alertIn(
  scope: Scope,
  input: Content | AlertOptions,
  description?: Content,
): Promise<void> {
  await openDialog<void>(scope, normalize(input, description)).result
}

export async function confirmIn(
  scope: Scope,
  input: Content | ConfirmOptions,
  description?: Content,
): Promise<boolean> {
  const options = normalize(input, description)
  const text = messages(scope)
  const { status } = await openDialog(scope, {
    role: 'alertdialog',
    confirm: text.confirm,
    cancel: text.cancel,
    ...options,
  }).result
  return status === 'confirmed'
}
