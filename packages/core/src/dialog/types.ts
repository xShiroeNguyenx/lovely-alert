import type { Content } from '../content'
import type { Theme } from '../scope'

export type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'info' | 'question'

export type ActionVariant = 'primary' | 'danger' | 'secondary'

export interface ActionOptions {
  label: string
  variant?: ActionVariant
}

/** A label, full options, or `false` to leave the button out. */
export type ActionInput = string | ActionOptions | false

export type DismissReason =
  /** The cancel button. */
  | 'cancel'
  /** The Escape key (or the platform's close gesture, e.g. Android back). */
  | 'escape'
  /** A click on the backdrop. */
  | 'outside'
  /** The corner close button. */
  | 'close'
  | 'timer'
  /** Another dialog opened with `stacking: 'replace'`. */
  | 'replaced'
  /** The `signal` passed in the options aborted. */
  | 'abort'
  /** A bottom sheet was dragged down. */
  | 'drag'
  /** `handle.dismiss()` was called. */
  | 'api'
  /** There is no DOM to render into (server-side rendering). */
  | 'unavailable'

export type DialogResult<T = unknown> =
  | { status: 'confirmed'; value: T }
  | { status: 'denied' }
  | { status: 'dismissed'; reason: DismissReason }

export interface Dismissible {
  /** Close on Escape. Default: `true`. */
  escape?: boolean
  /** Close on a backdrop click. Default: `true` for dialogs, `false` for `confirm()`. */
  outside?: boolean
}

export interface DialogOptions<T = unknown> {
  /** A small line above the title (a category, a step counter…). */
  eyebrow?: Content
  title?: Content
  description?: Content
  /** Free-form content below the description. */
  body?: Content
  /** Colours the icon and the confirm button. Default: `neutral`. */
  tone?: Tone
  /** Defaults to the tone's icon; `false` hides it; any content replaces it. */
  icon?: Content | boolean

  /** Primary action. Default: the locale's "OK". */
  confirm?: ActionInput
  /** Secondary, non-dismissing "no" action (resolves `denied`). Default: none. */
  deny?: ActionInput
  /** Dismissing action. Default: none (`confirm()` adds one). */
  cancel?: ActionInput
  /** Show a close button in the corner. Default: `false`. */
  closeButton?: boolean

  /** `false` blocks every implicit way out; an object picks them individually. */
  dismissible?: boolean | Dismissible
  /** `alertdialog` announces the dialog as requiring a response. Default: `dialog`. */
  role?: 'dialog' | 'alertdialog'

  /**
   * The element (or the event from it) the dialog grows out of and returns to.
   * Defaults to the focused element; `false` uses the plain entrance.
   */
  from?: Event | Element | false | null
  /** `auto` becomes a bottom sheet on narrow screens. Default: `auto`. */
  presentation?: 'auto' | 'dialog' | 'sheet'
  /**
   * What to do when another dialog is already open: put this one on top,
   * dismiss the others, or wait for them to finish. Default: `stack`.
   */
  stacking?: 'stack' | 'replace' | 'queue'
  /** Auto-dismiss after this many milliseconds. */
  timer?: number
  /** Dismiss when this signal aborts. */
  signal?: AbortSignal

  theme?: Theme
  skin?: string
  /** Extra class names for the `<dialog>` element. */
  class?: string
  /** Any CSS width for the surface, e.g. `32rem`. */
  width?: string

  /**
   * Runs when the confirm action is pressed. The button shows a loading state
   * while it is pending. Return `false` to keep the dialog open, throw to show
   * the error inside it, or return a value to resolve with.
   */
  onConfirm?: () => T | false | undefined | Promise<T | false | undefined>
  /** Runs when the deny action is pressed. Return `false` to keep the dialog open. */
  onDeny?: () => false | undefined | Promise<false | undefined>
  /** Called once the dialog is in the top layer. */
  onOpen?: (element: HTMLDialogElement) => void
  /** Called after the exit animation, once the dialog is gone. */
  onClose?: (result: DialogResult<T>) => void
}

export interface DialogHandle<T = unknown> {
  readonly element: HTMLDialogElement | null
  readonly result: Promise<DialogResult<T>>
  /** Change options of the open dialog in place. */
  update(patch: Partial<DialogOptions<T>>): void
  /** Close as confirmed with `value`. Skips `onConfirm`. */
  close(value?: T): void
  dismiss(reason?: DismissReason): void
}
