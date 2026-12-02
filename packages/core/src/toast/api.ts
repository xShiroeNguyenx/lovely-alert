import type { Content, RenderContent } from '../content'
import type { Scope } from '../scope'
import { toastRuntime } from './runtime'
import type { ToastHandle, ToastOptions, ToastTone } from './types'

type ToastUpdate = ToastOptions & { title: Content }

/** Content that is not a render function, so a function here always means "compute the message". */
type Message = Exclude<Content, RenderContent>

export interface PromiseMessages<T> {
  loading: Content
  /** Text, or a function of the resolved value returning text or full toast options. */
  success: Message | ((value: T) => Content | ToastUpdate)
  /** Text, or a function of the rejection reason returning text or full toast options. */
  error: Message | ((reason: unknown) => Content | ToastUpdate)
}

export interface Toast {
  (title: Content, options?: ToastOptions): ToastHandle
  success(title: Content, options?: ToastOptions): ToastHandle
  /** Same as `danger`; kept because everyone reaches for `toast.error`. */
  error(title: Content, options?: ToastOptions): ToastHandle
  danger(title: Content, options?: ToastOptions): ToastHandle
  warning(title: Content, options?: ToastOptions): ToastHandle
  info(title: Content, options?: ToastOptions): ToastHandle
  /** A spinner that stays until you update or dismiss it. */
  loading(title: Content, options?: ToastOptions): ToastHandle
  /**
   * Follow a promise: a loading toast that turns into success or error in place.
   * Returns the same promise, so you can keep chaining on it.
   */
  promise<T>(
    promise: Promise<T> | (() => Promise<T>),
    messages: PromiseMessages<T>,
    options?: ToastOptions,
  ): Promise<T>
  /** Dismiss one toast by id, or every toast when called without one. */
  dismiss(id?: string): void
}

const isUpdate = (value: unknown): value is ToastUpdate =>
  typeof value === 'object' &&
  value !== null &&
  Object.getPrototypeOf(value) === Object.prototype &&
  'title' in value

function settle<A>(
  message: Message | ((arg: A) => Content | ToastUpdate),
  arg: A,
  tone: ToastTone,
): ToastUpdate {
  const resolved = typeof message === 'function' ? message(arg) : message
  const update = isUpdate(resolved) ? resolved : { title: resolved as Content }
  // `duration: undefined` drops the loading toast's "stay forever" and restores the default.
  return { tone, duration: undefined, ...update }
}

/** Build the `toast` function for a scope. */
export function createToast(getScope: () => Scope): Toast {
  const show = (title: Content, options?: ToastOptions): ToastHandle =>
    toastRuntime(getScope()).show(title, options)
  const withTone =
    (tone: ToastTone) =>
    (title: Content, options?: ToastOptions): ToastHandle =>
      show(title, { ...options, tone })

  return Object.assign(show, {
    success: withTone('success'),
    error: withTone('danger'),
    danger: withTone('danger'),
    warning: withTone('warning'),
    info: withTone('info'),
    loading: withTone('loading'),
    promise<T>(
      input: Promise<T> | (() => Promise<T>),
      messages: PromiseMessages<T>,
      options?: ToastOptions,
    ): Promise<T> {
      const promise = typeof input === 'function' ? input() : input
      const handle = show(messages.loading, { ...options, tone: 'loading' })
      promise.then(
        (value) => handle.update(settle(messages.success, value, 'success')),
        (reason) => handle.update(settle(messages.error, reason, 'danger')),
      )
      return promise
    },
    dismiss: (id?: string) => toastRuntime(getScope()).dismiss(id),
  })
}
