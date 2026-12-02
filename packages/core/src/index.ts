import type { Content } from './content'
import { type AlertOptions, alertIn, type ConfirmOptions, confirmIn } from './dialog/api'
import { openDialog } from './dialog/controller'
import type { DialogHandle, DialogOptions } from './dialog/types'
import {
  type FormOptions,
  formIn,
  type PromptOptions,
  promptIn,
  type StepOptions,
  type StepsOptions,
  type StepsOutput,
  stepsIn,
} from './form/api'
import type {
  Field,
  Fields,
  FieldValue,
  FormOutput,
  StandardSchemaV1,
  TextField,
} from './form/types'
import { createScope, defaultScope, type LovelyConfig } from './scope'
import { createToast, type Toast } from './toast/api'
import { VERSION } from './version'

/** Open a dialog and get a handle to update, close or await it. */
export function dialog<T = unknown>(options: DialogOptions<T> = {}): DialogHandle<T> {
  return openDialog(defaultScope(), options)
}

/** Show a message with a single acknowledging action. Resolves once it is gone. */
export function alert(input: Content | AlertOptions, description?: Content): Promise<void> {
  return alertIn(defaultScope(), input, description)
}

/** Ask a yes/no question. Resolves `true` only if the confirm action was taken. */
export function confirm(input: Content | ConfirmOptions, description?: Content): Promise<boolean> {
  return confirmIn(defaultScope(), input, description)
}

/**
 * Show a toast: `toast('Saved')`, `toast.success(…)`, `toast.promise(…)`.
 * A title on its own is a pill; add a description or an action and it becomes a card.
 */
export const toast: Toast = /* @__PURE__ */ createToast(defaultScope)

/**
 * Ask for several values at once. Resolves with them (or the schema's output) once they are
 * valid, or `null` if the form was dismissed.
 */
export function form<const F extends Fields, S extends StandardSchemaV1 | undefined = undefined>(
  options: FormOptions<F, S>,
): Promise<FormOutput<F, S> | null> {
  return formIn(defaultScope(), options)
}

/** Ask for one value. Resolves with it, or `null` if dismissed. */
export function prompt<F extends Field = TextField>(
  input: Content | PromptOptions<F>,
): Promise<FieldValue<F> | null> {
  return promptIn(defaultScope(), input)
}

/**
 * A multi-step form in one dialog: Next and Back swap the content in place.
 * Resolves with each step's values, in order, or `null` if dismissed.
 */
export function steps<
  // biome-ignore lint/suspicious/noExplicitAny: each step keeps its own field types.
  const S extends readonly StepOptions<any, any>[],
>(list: S, options?: StepsOptions): Promise<StepsOutput<S> | null> {
  return stepsIn(defaultScope(), list, options)
}

export interface Lovely {
  toast: Toast
  form<const F extends Fields, S extends StandardSchemaV1 | undefined = undefined>(
    options: FormOptions<F, S>,
  ): Promise<FormOutput<F, S> | null>
  prompt<F extends Field = TextField>(
    input: Content | PromptOptions<F>,
  ): Promise<FieldValue<F> | null>
  // biome-ignore lint/suspicious/noExplicitAny: each step keeps its own field types.
  steps<const S extends readonly StepOptions<any, any>[]>(
    list: S,
    options?: StepsOptions,
  ): Promise<StepsOutput<S> | null>
  dialog<T = unknown>(options?: DialogOptions<T>): DialogHandle<T>
  alert(input: Content | AlertOptions, description?: Content): Promise<void>
  confirm(input: Content | ConfirmOptions, description?: Content): Promise<boolean>
}

/** An isolated instance with its own config and dialog stack (micro-frontends, shadow roots, tests). */
export function createLovely(config: LovelyConfig = {}): Lovely {
  const scope = createScope(config)
  return {
    dialog: (options = {}) => openDialog(scope, options),
    alert: (input, description) => alertIn(scope, input, description),
    confirm: (input, description) => confirmIn(scope, input, description),
    toast: createToast(() => scope),
    form: (options) => formIn(scope, options),
    prompt: (input) => promptIn(scope, input),
    steps: (list, options) => stepsIn(scope, list, options),
  }
}

export type { Cleanup, Content, MarkupContent, RenderContent } from './content'
export { html, isMarkup, trusted } from './content'
export type { AlertOptions, ConfirmOptions } from './dialog/api'
export type {
  ActionInput,
  ActionOptions,
  ActionVariant,
  DialogHandle,
  DialogOptions,
  DialogResult,
  Dismissible,
  DismissReason,
  Tone,
} from './dialog/types'
export type { FormOptions, PromptOptions, StepOptions, StepsOptions, StepsOutput } from './form/api'
export type {
  BuiltinField,
  CheckboxField,
  ChoiceOption,
  CustomField,
  Field,
  FieldCheck,
  FieldContext,
  FieldControl,
  Fields,
  FieldValue,
  FormErrors,
  FormOutput,
  FormValues,
  NumberField,
  RadioField,
  SelectField,
  StandardSchemaV1,
  TextareaField,
  TextField,
} from './form/types'
export type { Messages } from './i18n'
export { en, format } from './i18n'
export type { LovelyConfig, Theme, ToastConfig, ToastPosition } from './scope'
export { configure } from './scope'
export { defineTheme } from './theme/define'
export type { ThemeCssOptions, ThemeTokens, ThemeValue } from './theme/theme'
export { themeCss } from './theme/theme'
export type { PromiseMessages, Toast } from './toast/api'
export type {
  ToastAction,
  ToastDismissReason,
  ToastHandle,
  ToastOptions,
  ToastTone,
} from './toast/types'
export { VERSION }
