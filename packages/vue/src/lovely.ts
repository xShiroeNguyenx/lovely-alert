import {
  type AlertOptions,
  alert,
  type ConfirmOptions,
  type Content,
  confirm,
  type DialogHandle,
  type DialogOptions,
  dialog,
  type Field,
  type FieldValue,
  form,
  type Lovely,
  type PromptOptions,
  prompt,
  type RenderContent,
  steps,
  type TextField,
  type Toast,
  type ToastHandle,
  type ToastOptions,
  toast,
} from 'lovely-alert'
import type { AppContext } from 'vue'
import { isOptions, toContent, toOptions, type VueContent, type WithVueContent } from './content'

export type VueDialogOptions<T = unknown> = WithVueContent<DialogOptions<T>>
export type VueAlertOptions = WithVueContent<AlertOptions>
export type VueConfirmOptions = WithVueContent<ConfirmOptions>
export type VuePromptOptions<F extends Field = TextField> = WithVueContent<PromptOptions<F>>
export type VueToastOptions = WithVueContent<ToastOptions>
export type VueToastUpdate = VueToastOptions & { title: VueContent }

export interface VueDialogHandle<T = unknown> extends Omit<DialogHandle<T>, 'update'> {
  /** Change options of the open dialog in place; content may be VNodes. */
  update(patch: Partial<VueDialogOptions<T>>): void
}

export interface VueToastHandle extends Omit<ToastHandle, 'update'> {
  update(patch: VueToastOptions & { title?: VueContent }): void
}

type VueMessage<A> = Exclude<VueContent, RenderContent> | ((arg: A) => VueContent | VueToastUpdate)

export interface VuePromiseMessages<T> {
  loading: VueContent
  success: VueMessage<T>
  error: VueMessage<unknown>
}

type Show = (title: VueContent, options?: VueToastOptions) => VueToastHandle

/** `toast` from `lovely-alert`, accepting VNodes as content. */
export interface VueToast extends Show {
  success: Show
  error: Show
  danger: Show
  warning: Show
  info: Show
  loading: Show
  promise<T>(
    promise: Promise<T> | (() => Promise<T>),
    messages: VuePromiseMessages<T>,
    options?: VueToastOptions,
  ): Promise<T>
  dismiss(id?: string): void
}

/** The overlay functions, accepting VNodes as content. */
export interface VueLovely {
  dialog<T = unknown>(options?: VueDialogOptions<T>): VueDialogHandle<T>
  alert(input: VueContent | VueAlertOptions, description?: VueContent): Promise<void>
  confirm(input: VueContent | VueConfirmOptions, description?: VueContent): Promise<boolean>
  prompt<F extends Field = TextField>(
    input: VueContent | VuePromptOptions<F>,
  ): Promise<FieldValue<F> | null>
  toast: VueToast
}

export const defaultLovely: Lovely = { dialog, alert, confirm, prompt, form, steps, toast }

function wrapToast(base: Toast, context: AppContext | null): VueToast {
  const title = (value: VueContent): Content => toContent(value, context) ?? ''
  const handleOf = (handle: ToastHandle): VueToastHandle => ({
    id: handle.id,
    update: (patch) => handle.update(toOptions<ToastOptions & { title?: Content }>(patch, context)),
    dismiss: () => handle.dismiss(),
  })
  const withTone =
    (show: Toast['success']): Show =>
    (value, options) =>
      handleOf(show(title(value), options && toOptions<ToastOptions>(options, context)))
  const message =
    <A>(input: VueMessage<A>) =>
    (arg: A) => {
      const resolved = typeof input === 'function' ? input(arg) : input
      return isOptions(resolved) && 'title' in resolved
        ? toOptions<ToastOptions & { title: Content }>(resolved, context)
        : title(resolved as VueContent)
    }
  return Object.assign(withTone(base), {
    success: withTone(base.success),
    error: withTone(base.error),
    danger: withTone(base.danger),
    warning: withTone(base.warning),
    info: withTone(base.info),
    loading: withTone(base.loading),
    promise: <T>(
      promise: Promise<T> | (() => Promise<T>),
      messages: VuePromiseMessages<T>,
      options?: VueToastOptions,
    ): Promise<T> =>
      base.promise(
        promise,
        {
          loading: title(messages.loading),
          success: message(messages.success),
          error: message(messages.error),
        },
        options && toOptions<ToastOptions>(options, context),
      ),
    dismiss: (id?: string) => base.dismiss(id),
  })
}

function withSignal<O extends { signal?: AbortSignal }>(options: O, own?: AbortSignal): O {
  if (!own) return options
  const signal = options.signal ? AbortSignal.any([options.signal, own]) : own
  return { ...options, signal }
}

/**
 * Bind the overlay functions of `base` to an app context (for VNode content) and,
 * optionally, to a signal that dismisses every dialog they opened.
 */
export function createVueLovely(
  base: Lovely,
  context: AppContext | null,
  signal?: () => AbortSignal,
): VueLovely {
  const options = (input: unknown, description?: VueContent): object =>
    isOptions(input) ? input : { title: input, description }
  return {
    dialog: <T>(input: VueDialogOptions<T> = {}): VueDialogHandle<T> => {
      const handle = base.dialog<T>(
        withSignal(toOptions<DialogOptions<T>>(input, context), signal?.()),
      )
      return {
        element: handle.element,
        result: handle.result,
        update: (patch) => handle.update(toOptions<Partial<DialogOptions<T>>>(patch, context)),
        close: (value) => handle.close(value),
        dismiss: (reason) => handle.dismiss(reason),
      }
    },
    alert: (input, description) =>
      base.alert(
        withSignal(toOptions<AlertOptions>(options(input, description), context), signal?.()),
      ),
    confirm: (input, description) =>
      base.confirm(
        withSignal(toOptions<ConfirmOptions>(options(input, description), context), signal?.()),
      ),
    prompt: <F extends Field = TextField>(input: VueContent | VuePromptOptions<F>) =>
      base.prompt<F>(withSignal(toOptions<PromptOptions<F>>(options(input), context), signal?.())),
    toast: wrapToast(base.toast, context),
  }
}
