import type { Content } from '../content'
import type { Messages } from '../i18n'

/** Error message, or nothing when the value is fine. */
export type FieldCheck = string | undefined

interface FieldBase<T> {
  label?: Content
  /** Help text under the label. */
  hint?: Content
  required?: boolean
  disabled?: boolean
  /** Runs after the browser's own checks pass. Return a message to reject the value. */
  validate?: (value: T) => FieldCheck | Promise<FieldCheck>
}

export interface TextField extends FieldBase<string> {
  type?:
    | 'text'
    | 'email'
    | 'password'
    | 'url'
    | 'tel'
    | 'search'
    | 'date'
    | 'time'
    | 'datetime-local'
    | 'month'
    | 'week'
    | 'color'
  value?: string
  placeholder?: string
  minLength?: number
  maxLength?: number
  pattern?: string
  autocomplete?: string
  /** Strip surrounding whitespace before validating and returning. Default: `true`. */
  trim?: boolean
}

export interface TextareaField extends FieldBase<string> {
  type: 'textarea'
  value?: string
  placeholder?: string
  rows?: number
  minLength?: number
  maxLength?: number
  trim?: boolean
}

export interface NumberField extends FieldBase<number | null> {
  type: 'number' | 'range'
  value?: number
  placeholder?: string
  min?: number
  max?: number
  step?: number
}

export interface ChoiceOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectField extends FieldBase<string> {
  type: 'select'
  options: readonly (string | ChoiceOption)[]
  value?: string
  /** A first, unselectable option shown while nothing is chosen. */
  placeholder?: string
}

export interface RadioField extends FieldBase<string> {
  type: 'radio'
  options: readonly (string | ChoiceOption)[]
  value?: string
}

export interface CheckboxField extends FieldBase<boolean> {
  type: 'checkbox' | 'switch'
  value?: boolean
}

/** What a custom field gets to build itself. */
export interface FieldContext {
  /** Put this on the element that should receive focus and the label's `for`. */
  id: string
  name: string
  /** Space-separated ids for `aria-describedby` (hint + error message). */
  describedBy: string
  /** A previously entered value to restore (when going back in `steps()`), if any. */
  initial: unknown
  messages: Messages
  /** Add a stylesheet to the document once (under `key`). */
  adopt(key: string, css: string): void
}

export interface FieldControl<T> {
  element: HTMLElement
  /** Receives focus when the field is first or has an error. */
  focusTarget: HTMLElement
  read(): T
  /** The field's built-in checks: an error message, or `''` when valid. */
  check(): string
  /** The control is a group (radios, stars…): it is wrapped in a fieldset with a legend. */
  grouped?: boolean
  /** Put the label after the control, on the same line (checkboxes, switches). */
  inline?: boolean
}

/** A field you build yourself, like the ones in `lovely-alert/inputs`. */
export interface CustomField<T> extends FieldBase<T> {
  type: 'custom'
  create(context: FieldContext): FieldControl<T>
}

export type BuiltinField =
  | TextField
  | TextareaField
  | NumberField
  | SelectField
  | RadioField
  | CheckboxField

// biome-ignore lint/suspicious/noExplicitAny: custom fields can hold any value type.
export type Field = BuiltinField | CustomField<any>

export type Fields = Record<string, Field>

/** The value type a field produces. */
export type FieldValue<F> = F extends {
  type: 'custom'
  create(context: FieldContext): FieldControl<infer T>
}
  ? T
  : F extends { type: 'number' | 'range' }
    ? number | null
    : F extends { type: 'checkbox' | 'switch' }
      ? boolean
      : string

export type FormValues<F extends Fields> = { -readonly [K in keyof F]: FieldValue<F[K]> }

/**
 * Standard Schema v1 (https://standardschema.dev), implemented by Zod, Valibot,
 * ArkType and others. Copied here so there is no dependency.
 */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (value: unknown) => StandardResult<Output> | Promise<StandardResult<Output>>
    readonly types?: { readonly input: Input; readonly output: Output } | undefined
  }
}

export type StandardResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: readonly StandardIssue[] }

export interface StandardIssue {
  readonly message: string
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined
}

/** Errors keyed by field name. A plain string is an error for the form as a whole. */
export type FormErrors = string | Readonly<Record<string, string | undefined>>

/** The output of a form: the schema's output when there is a schema, the field values otherwise. */
export type FormOutput<F extends Fields, S> =
  // biome-ignore lint/suspicious/noExplicitAny: matching any schema input.
  S extends StandardSchemaV1<any, infer O> ? O : FormValues<F>
