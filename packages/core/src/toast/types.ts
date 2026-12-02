import type { Content } from '../content'
import type { Tone } from '../dialog/types'
import type { ToastPosition } from '../scope'

export type ToastTone = Tone | 'loading'

export type ToastDismissReason = 'timer' | 'swipe' | 'close' | 'action' | 'api'

export interface ToastAction {
  label: string
  /** Return `false` to keep the toast open after the click. */
  onClick: (event: MouseEvent) => unknown
}

export interface ToastOptions {
  /** Reuse an id to update that toast instead of adding another. */
  id?: string
  /** Secondary text. A toast with a description or an action is a card, otherwise a pill. */
  description?: Content
  tone?: ToastTone
  /** Defaults to the tone's icon; `false` hides it; any content replaces it. */
  icon?: Content | false
  /** Milliseconds before it leaves. `Infinity` keeps it until dismissed. */
  duration?: number
  action?: ToastAction
  /** Show a close button. Default: `false`. */
  closeButton?: boolean
  /** Allow swiping it away. Default: `true`. */
  dismissible?: boolean
  position?: ToastPosition
  /** Extra class names for the toast element. */
  class?: string
  onDismiss?: (reason: ToastDismissReason) => void
}

/** What the runtime stores for each toast. */
export interface ToastRecord extends ToastOptions {
  id: string
  title: Content
}

export interface ToastHandle {
  readonly id: string
  /** Change the toast in place; its size morphs to fit. */
  update(patch: ToastOptions & { title?: Content }): void
  dismiss(): void
}
