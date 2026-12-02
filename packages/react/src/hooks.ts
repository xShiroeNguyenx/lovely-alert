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
import { useCallback, useContext, useEffect, useMemo, useRef } from 'react'
import {
  isOptions,
  PortalContext,
  type PortalRenderer,
  type ReactContent,
  rootRenderer,
  toContent,
  toOptions,
  type WithReactContent,
} from './content'
import { useInstance } from './provider'

export type ReactDialogOptions<T = unknown> = WithReactContent<DialogOptions<T>>
export type ReactAlertOptions = WithReactContent<AlertOptions>
export type ReactConfirmOptions = WithReactContent<ConfirmOptions>
export type ReactPromptOptions<F extends Field = TextField> = WithReactContent<PromptOptions<F>>
export type ReactToastOptions = WithReactContent<ToastOptions>
export type ReactToastUpdate = ReactToastOptions & { title: ReactContent }

export interface ReactDialogHandle<T = unknown> extends Omit<DialogHandle<T>, 'update'> {
  /** Change options of the open dialog in place; content may be React nodes. */
  update(patch: Partial<ReactDialogOptions<T>>): void
}

export interface ReactToastHandle extends Omit<ToastHandle, 'update'> {
  update(patch: ReactToastOptions & { title?: ReactContent }): void
}

/** A message for `toast.promise`; a function computes it from the outcome. */
type ReactMessage<A> =
  | Exclude<ReactContent, RenderContent>
  | ((arg: A) => ReactContent | ReactToastUpdate)

export interface ReactPromiseMessages<T> {
  loading: ReactContent
  success: ReactMessage<T>
  error: ReactMessage<unknown>
}

type Show = (title: ReactContent, options?: ReactToastOptions) => ReactToastHandle

/** `toast` from `lovely-alert`, accepting React nodes as content. */
export interface ReactToast extends Show {
  success: Show
  error: Show
  danger: Show
  warning: Show
  info: Show
  loading: Show
  promise<T>(
    promise: Promise<T> | (() => Promise<T>),
    messages: ReactPromiseMessages<T>,
    options?: ReactToastOptions,
  ): Promise<T>
  dismiss(id?: string): void
}

/** The overlay functions, bound to the nearest provider and accepting React nodes as content. */
export interface ReactLovely {
  dialog<T = unknown>(options?: ReactDialogOptions<T>): ReactDialogHandle<T>
  alert(input: ReactContent | ReactAlertOptions, description?: ReactContent): Promise<void>
  confirm(input: ReactContent | ReactConfirmOptions, description?: ReactContent): Promise<boolean>
  prompt<F extends Field = TextField>(
    input: ReactContent | ReactPromptOptions<F>,
  ): Promise<FieldValue<F> | null>
  toast: ReactToast
}

const defaultLovely: Lovely = { dialog, alert, confirm, prompt, form, steps, toast }

function wrapToast(base: Toast, renderer: PortalRenderer): ReactToast {
  const title = (value: ReactContent): Content => toContent(value, renderer) ?? ''
  const handleOf = (handle: ToastHandle): ReactToastHandle => ({
    id: handle.id,
    update: (patch) =>
      handle.update(toOptions<ToastOptions & { title?: Content }>(patch, renderer)),
    dismiss: () => handle.dismiss(),
  })
  const withTone =
    (show: Toast['success']): Show =>
    (value, options) =>
      handleOf(show(title(value), options && toOptions<ToastOptions>(options, renderer)))
  const message =
    <A>(input: ReactMessage<A>) =>
    (arg: A) => {
      const resolved = typeof input === 'function' ? input(arg) : input
      return isOptions(resolved) && 'title' in resolved
        ? toOptions<ToastOptions & { title: Content }>(resolved, renderer)
        : title(resolved as ReactContent)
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
      messages: ReactPromiseMessages<T>,
      options?: ReactToastOptions,
    ): Promise<T> =>
      base.promise(
        promise,
        {
          loading: title(messages.loading),
          success: message(messages.success),
          error: message(messages.error),
        },
        options && toOptions<ToastOptions>(options, renderer),
      ),
    dismiss: (id?: string) => base.dismiss(id),
  })
}

/**
 * Dialogs opened through a hook are dismissed when the component that owns the hook
 * unmounts; dialogs opened anywhere else are left alone.
 */
function useOwnSignal(): () => AbortSignal {
  const state = useRef<{ controller: AbortController | null; mounted: boolean }>({
    controller: null,
    mounted: false,
  })
  useEffect(() => {
    const current = state.current
    current.mounted = true
    return () => {
      current.mounted = false
      // StrictMode unmounts and remounts right away; only a real unmount aborts.
      queueMicrotask(() => {
        if (current.mounted) return
        current.controller?.abort()
        current.controller = null
      })
    }
  }, [])
  return useCallback(() => {
    state.current.controller ??= new AbortController()
    return state.current.controller.signal
  }, [])
}

function withSignal<O extends { signal?: AbortSignal }>(options: O, own: AbortSignal): O {
  const signal = options.signal ? AbortSignal.any([options.signal, own]) : own
  return { ...options, signal }
}

/**
 * All overlay functions in one object, stable across renders. Content may be React nodes;
 * inside a `<LovelyProvider>` it renders as portals and sees the provider's context.
 */
export function useLovely(): ReactLovely {
  const renderer = useContext(PortalContext) ?? rootRenderer
  const base = useInstance() ?? defaultLovely
  const signal = useOwnSignal()

  return useMemo<ReactLovely>(() => {
    const options = (input: unknown, description?: ReactContent): object =>
      isOptions(input) ? input : { title: input, description }
    return {
      dialog: <T>(input: ReactDialogOptions<T> = {}): ReactDialogHandle<T> => {
        const handle = base.dialog<T>(
          withSignal(toOptions<DialogOptions<T>>(input, renderer), signal()),
        )
        return {
          element: handle.element,
          result: handle.result,
          update: (patch) => handle.update(toOptions<Partial<DialogOptions<T>>>(patch, renderer)),
          close: (value) => handle.close(value),
          dismiss: (reason) => handle.dismiss(reason),
        }
      },
      alert: (input, description) =>
        base.alert(
          withSignal(toOptions<AlertOptions>(options(input, description), renderer), signal()),
        ),
      confirm: (input, description) =>
        base.confirm(
          withSignal(toOptions<ConfirmOptions>(options(input, description), renderer), signal()),
        ),
      prompt: <F extends Field = TextField>(input: ReactContent | ReactPromptOptions<F>) =>
        base.prompt<F>(withSignal(toOptions<PromptOptions<F>>(options(input), renderer), signal())),
      toast: wrapToast(base.toast, renderer),
    }
  }, [base, renderer, signal])
}

/** `confirm()` that accepts React nodes. Stable across renders. */
export const useConfirm = (): ReactLovely['confirm'] => useLovely().confirm
/** `alert()` that accepts React nodes. Stable across renders. */
export const useAlert = (): ReactLovely['alert'] => useLovely().alert
/** `prompt()` that accepts React nodes. Stable across renders. */
export const usePrompt = (): ReactLovely['prompt'] => useLovely().prompt
/** `dialog()` that accepts React nodes, also in `handle.update()`. Stable across renders. */
export const useDialog = (): ReactLovely['dialog'] => useLovely().dialog
/** `toast` that accepts React nodes, also in `handle.update()`. Stable across renders. */
export const useToast = (): ReactToast => useLovely().toast
