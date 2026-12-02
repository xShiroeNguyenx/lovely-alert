// The option reference: one entry per public option, checked against the core's types at
// compile time. Every `satisfies Record<keyof X, OptionDoc>` below fails typecheck when the core
// gains (or loses) an option that is not documented here.
import type {
  ActionOptions,
  CheckboxField,
  CustomField,
  DialogOptions,
  Dismissible,
  Fields,
  FormOptions,
  LovelyConfig,
  Messages,
  NumberField,
  PromptOptions,
  RadioField,
  SelectField,
  StepOptions,
  StepsOptions,
  TextareaField,
  TextField,
  ThemeTokens,
  ToastAction,
  ToastConfig,
  ToastOptions,
} from 'lovely-alert'
import type { ConfettiOptions } from 'lovely-alert/effects'
import type { OtpOptions, RatingOptions, TagsOptions } from 'lovely-alert/inputs'

/** What a value must look like, in a form a validator can check. */
export type OptionKind =
  | { readonly kind: 'string' }
  | { readonly kind: 'number' }
  | { readonly kind: 'boolean' }
  | { readonly kind: 'enum'; readonly values: readonly (string | number | boolean | null)[] }
  /** Text in JSON; in code also a Node, html(), trusted() or a render function. */
  | { readonly kind: 'content' }
  /** Only expressible in code. */
  | { readonly kind: 'function' }
  /** A live object (Element, Event, AbortSignal, schema): only expressible in code. */
  | { readonly kind: 'runtime' }
  | { readonly kind: 'object'; readonly fields: Readonly<Record<string, OptionDoc>> }
  | { readonly kind: 'record'; readonly values: OptionKind }
  | { readonly kind: 'array'; readonly items: OptionKind }
  | { readonly kind: 'union'; readonly of: readonly OptionKind[] }
  /** A form field: checked against the field type named by its `type`. */
  | { readonly kind: 'field' }
  | { readonly kind: 'any' }

export interface OptionDoc {
  /** The TypeScript type, as text. */
  readonly type: string
  readonly description: string
  /** The default, as text, when there is one. */
  readonly default?: string
  readonly kind: OptionKind
  readonly required?: boolean
}

export type OptionDocs = Readonly<Record<string, OptionDoc>>

const string = { kind: 'string' } as const
const number = { kind: 'number' } as const
const boolean = { kind: 'boolean' } as const
const content = { kind: 'content' } as const
const fn = { kind: 'function' } as const
const runtime = { kind: 'runtime' } as const
const field = { kind: 'field' } as const
const oneOf = <const V extends readonly (string | number | boolean | null)[]>(...values: V) =>
  ({ kind: 'enum', values }) as const
const union = <const O extends readonly OptionKind[]>(...of: O) => ({ kind: 'union', of }) as const
const object = (fields: OptionDocs) => ({ kind: 'object', fields }) as const

function pick<T extends OptionDocs, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((key) => [key, source[key]])) as Pick<T, K>
}
function omit<T extends OptionDocs, K extends keyof T>(source: T, keys: readonly K[]): Omit<T, K> {
  return Object.fromEntries(
    Object.entries(source).filter(([key]) => !(keys as readonly PropertyKey[]).includes(key)),
  ) as Omit<T, K>
}

export const TONES = ['neutral', 'success', 'danger', 'warning', 'info', 'question'] as const
export const TOAST_POSITIONS = [
  'top-start',
  'top-center',
  'top-end',
  'bottom-start',
  'bottom-center',
  'bottom-end',
] as const
export const THEMES = ['auto', 'light', 'dark', 'inherit'] as const
export const BUILTIN_SKINS = ['solid', 'glass', 'minimal'] as const
export const TEXT_TYPES = [
  'text',
  'email',
  'password',
  'url',
  'tel',
  'search',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
  'color',
] as const

export const actionOptions = {
  label: { type: 'string', description: 'Button text.', kind: string, required: true },
  variant: {
    type: "'primary' | 'danger' | 'secondary'",
    description: 'Button style. The confirm button follows the tone when not set.',
    kind: oneOf('primary', 'danger', 'secondary'),
  },
} as const satisfies Record<keyof ActionOptions, OptionDoc>

const action = union(string, oneOf(false), object(actionOptions))

export const dismissibleOptions = {
  escape: { type: 'boolean', description: 'Close on Escape.', default: 'true', kind: boolean },
  outside: {
    type: 'boolean',
    description: 'Close on a backdrop click.',
    default: '`true` for dialogs, `false` for confirm() and forms',
    kind: boolean,
  },
} as const satisfies Record<keyof Dismissible, OptionDoc>

export const dialogOptions = {
  eyebrow: {
    type: 'Content',
    description: 'A small line above the title (a category, a step counter…).',
    kind: content,
  },
  title: { type: 'Content', description: 'The heading.', kind: content },
  description: { type: 'Content', description: 'Text under the title.', kind: content },
  body: {
    type: 'Content',
    description: 'Free-form content below the description; a render function gets the slot.',
    kind: content,
  },
  tone: {
    type: "'neutral' | 'success' | 'danger' | 'warning' | 'info' | 'question'",
    description: 'Colours the icon and the confirm button.',
    default: "'neutral'",
    kind: oneOf(...TONES),
  },
  icon: {
    type: 'Content | boolean',
    description: "Defaults to the tone's icon; `false` hides it; any content replaces it.",
    kind: union(content, boolean),
  },
  confirm: {
    type: 'string | ActionOptions | false',
    description: 'Primary action. `false` leaves it out.',
    default: "the locale's OK",
    kind: action,
  },
  deny: {
    type: 'string | ActionOptions | false',
    description: 'Secondary, non-dismissing "no" action (resolves `denied`).',
    default: 'none',
    kind: action,
  },
  cancel: {
    type: 'string | ActionOptions | false',
    description: 'Dismissing action (resolves `dismissed` with reason `cancel`).',
    default: 'none (confirm() adds one)',
    kind: action,
  },
  closeButton: {
    type: 'boolean',
    description: 'Show a close button in the corner.',
    default: 'false',
    kind: boolean,
  },
  dismissible: {
    type: 'boolean | { escape?: boolean; outside?: boolean }',
    description: '`false` blocks every implicit way out; an object picks them individually.',
    default: 'true',
    kind: union(boolean, object(dismissibleOptions)),
  },
  role: {
    type: "'dialog' | 'alertdialog'",
    description: '`alertdialog` announces the dialog as requiring a response.',
    default: "'dialog' ('alertdialog' for confirm())",
    kind: oneOf('dialog', 'alertdialog'),
  },
  from: {
    type: 'Event | Element | false | null',
    description:
      'The element (or the event from it) the dialog grows out of and returns focus to. `false` uses the plain entrance.',
    default: 'the focused element',
    kind: union(runtime, oneOf(false, null)),
  },
  presentation: {
    type: "'auto' | 'dialog' | 'sheet'",
    description: '`auto` becomes a bottom sheet on narrow screens.',
    default: "'auto'",
    kind: oneOf('auto', 'dialog', 'sheet'),
  },
  stacking: {
    type: "'stack' | 'replace' | 'queue'",
    description:
      'When another dialog is open: put this one on top, dismiss the others, or wait for them.',
    default: "'stack'",
    kind: oneOf('stack', 'replace', 'queue'),
  },
  timer: {
    type: 'number',
    description: 'Auto-dismiss after this many milliseconds.',
    kind: number,
  },
  signal: { type: 'AbortSignal', description: 'Dismiss when this signal aborts.', kind: runtime },
  theme: {
    type: "'auto' | 'light' | 'dark' | 'inherit'",
    description: 'Colour scheme of this dialog.',
    default: "the configured theme ('auto')",
    kind: oneOf(...THEMES),
  },
  skin: {
    type: 'string',
    description: 'Visual skin: `solid`, `glass`, `minimal` or a theme name from defineTheme().',
    default: "the configured skin ('solid')",
    kind: string,
  },
  class: {
    type: 'string',
    description: 'Extra class names for the <dialog> element.',
    kind: string,
  },
  width: {
    type: 'string',
    description: 'Any CSS width for the surface, e.g. `32rem`.',
    kind: string,
  },
  onConfirm: {
    type: '() => T | false | undefined | Promise<T | false | undefined>',
    description:
      'Runs when confirm is pressed, with a loading state while pending. Return `false` to stay open, throw to show the error inside, or return a value to resolve with.',
    kind: fn,
  },
  onDeny: {
    type: '() => false | undefined | Promise<false | undefined>',
    description: 'Runs when deny is pressed. Return `false` to stay open.',
    kind: fn,
  },
  onOpen: {
    type: '(element: HTMLDialogElement) => void',
    description: 'Called once the dialog is in the top layer.',
    kind: fn,
  },
  onClose: {
    type: '(result: DialogResult<T>) => void',
    description: 'Called after the exit animation, once the dialog is gone.',
    kind: fn,
  },
} as const satisfies Record<keyof DialogOptions, OptionDoc>

export const toastActionOptions = {
  label: { type: 'string', description: 'Button text.', kind: string, required: true },
  onClick: {
    type: '(event: MouseEvent) => unknown',
    description: 'Return `false` to keep the toast open after the click.',
    kind: fn,
    required: true,
  },
} as const satisfies Record<keyof ToastAction, OptionDoc>

export const toastOptions = {
  id: {
    type: 'string',
    description: 'Reuse an id to update that toast instead of adding another.',
    kind: string,
  },
  description: {
    type: 'Content',
    description:
      'Secondary text. A toast with a description or an action is a card, otherwise a pill.',
    kind: content,
  },
  tone: {
    type: "Tone | 'loading'",
    description: 'Icon and colour. `loading` shows a spinner and stays until updated.',
    default: "'neutral'",
    kind: oneOf(...TONES, 'loading'),
  },
  icon: {
    type: 'Content | false',
    description: "Defaults to the tone's icon; `false` hides it; any content replaces it.",
    kind: union(content, oneOf(false)),
  },
  duration: {
    type: 'number',
    description: 'Milliseconds before it leaves. `Infinity` (code only) keeps it until dismissed.',
    default: '4000 (configurable)',
    kind: number,
  },
  action: {
    type: '{ label: string; onClick: (event) => unknown }',
    description: 'One action button.',
    kind: object(toastActionOptions),
  },
  closeButton: {
    type: 'boolean',
    description: 'Show a close button.',
    default: 'false',
    kind: boolean,
  },
  dismissible: {
    type: 'boolean',
    description: 'Allow swiping it away.',
    default: 'true',
    kind: boolean,
  },
  position: {
    type: 'ToastPosition',
    description: 'Where this toast shows; `start`/`end` follow the text direction.',
    default: "'bottom-end' (configurable)",
    kind: oneOf(...TOAST_POSITIONS),
  },
  class: { type: 'string', description: 'Extra class names for the toast element.', kind: string },
  onDismiss: {
    type: "(reason: 'timer' | 'swipe' | 'close' | 'action' | 'api') => void",
    description: 'Called when it leaves.',
    kind: fn,
  },
} as const satisfies Record<keyof ToastOptions, OptionDoc>

// Form fields ------------------------------------------------------------------------------------

const fieldBase = {
  label: { type: 'Content', description: 'Field label.', kind: content },
  hint: { type: 'Content', description: 'Help text under the label.', kind: content },
  required: { type: 'boolean', description: 'Must not be empty.', default: 'false', kind: boolean },
  disabled: {
    type: 'boolean',
    description: 'Read-only and skipped by focus.',
    default: 'false',
    kind: boolean,
  },
  validate: {
    type: '(value) => string | undefined | Promise<string | undefined>',
    description: "Runs after the browser's own checks pass. Return a message to reject the value.",
    kind: fn,
  },
} as const satisfies OptionDocs

const choice = union(
  string,
  object({
    value: { type: 'string', description: 'Submitted value.', kind: string, required: true },
    label: { type: 'string', description: 'Shown text.', kind: string, required: true },
    disabled: { type: 'boolean', description: 'Not selectable.', kind: boolean },
  }),
)

export const textField = {
  ...fieldBase,
  type: {
    type: TEXT_TYPES.map((name) => `'${name}'`).join(' | '),
    description: 'The input type. Leave it out for plain text.',
    default: "'text'",
    kind: oneOf(...TEXT_TYPES),
  },
  value: { type: 'string', description: 'Initial value.', kind: string },
  placeholder: { type: 'string', description: 'Placeholder text.', kind: string },
  minLength: { type: 'number', description: 'Minimum length.', kind: number },
  maxLength: { type: 'number', description: 'Maximum length.', kind: number },
  pattern: {
    type: 'string',
    description: 'A regular expression the value must match.',
    kind: string,
  },
  autocomplete: {
    type: 'string',
    description: 'The autocomplete hint, e.g. `email`.',
    kind: string,
  },
  trim: {
    type: 'boolean',
    description: 'Strip surrounding whitespace before validating and returning.',
    default: 'true',
    kind: boolean,
  },
} as const satisfies Record<keyof TextField, OptionDoc>

export const textareaField = {
  ...fieldBase,
  type: {
    type: "'textarea'",
    description: 'Multi-line text.',
    kind: oneOf('textarea'),
    required: true,
  },
  value: { type: 'string', description: 'Initial value.', kind: string },
  placeholder: { type: 'string', description: 'Placeholder text.', kind: string },
  rows: { type: 'number', description: 'Visible lines.', kind: number },
  minLength: { type: 'number', description: 'Minimum length.', kind: number },
  maxLength: { type: 'number', description: 'Maximum length.', kind: number },
  trim: {
    type: 'boolean',
    description: 'Strip surrounding whitespace.',
    default: 'true',
    kind: boolean,
  },
} as const satisfies Record<keyof TextareaField, OptionDoc>

export const numberField = {
  ...fieldBase,
  type: {
    type: "'number' | 'range'",
    description: 'A number input or a slider. The value is `number | null`.',
    kind: oneOf('number', 'range'),
    required: true,
  },
  value: { type: 'number', description: 'Initial value.', kind: number },
  placeholder: { type: 'string', description: 'Placeholder text.', kind: string },
  min: { type: 'number', description: 'Smallest value.', kind: number },
  max: { type: 'number', description: 'Largest value.', kind: number },
  step: { type: 'number', description: 'Granularity.', kind: number },
} as const satisfies Record<keyof NumberField, OptionDoc>

export const selectField = {
  ...fieldBase,
  type: { type: "'select'", description: 'A drop-down.', kind: oneOf('select'), required: true },
  options: {
    type: 'readonly (string | { value: string; label: string; disabled?: boolean })[]',
    description: 'The choices.',
    kind: { kind: 'array', items: choice },
    required: true,
  },
  value: { type: 'string', description: 'Initially selected value.', kind: string },
  placeholder: {
    type: 'string',
    description: 'A first, unselectable option shown while nothing is chosen.',
    kind: string,
  },
} as const satisfies Record<keyof SelectField, OptionDoc>

export const radioField = {
  ...fieldBase,
  type: {
    type: "'radio'",
    description: 'A group of radio buttons.',
    kind: oneOf('radio'),
    required: true,
  },
  options: {
    type: 'readonly (string | { value: string; label: string; disabled?: boolean })[]',
    description: 'The choices.',
    kind: { kind: 'array', items: choice },
    required: true,
  },
  value: { type: 'string', description: 'Initially selected value.', kind: string },
} as const satisfies Record<keyof RadioField, OptionDoc>

export const checkboxField = {
  ...fieldBase,
  type: {
    type: "'checkbox' | 'switch'",
    description: 'A checkbox or a switch. The value is a boolean.',
    kind: oneOf('checkbox', 'switch'),
    required: true,
  },
  value: { type: 'boolean', description: 'Initially checked.', default: 'false', kind: boolean },
} as const satisfies Record<keyof CheckboxField, OptionDoc>

export const customField = {
  ...fieldBase,
  type: {
    type: "'custom'",
    description: 'A field you build (otp(), rating() and tags() return one).',
    kind: oneOf('custom'),
    required: true,
  },
  create: {
    type: '(context: FieldContext) => FieldControl<T>',
    description: 'Builds the control: element, focus target, read() and check().',
    kind: fn,
    required: true,
  },
} as const satisfies Record<keyof CustomField<unknown>, OptionDoc>

/** Field docs by the value of their `type`. A missing `type` means a text field. */
export const fieldTypes: Readonly<Record<string, OptionDocs>> = {
  ...Object.fromEntries(TEXT_TYPES.map((name) => [name, textField])),
  textarea: textareaField,
  number: numberField,
  range: numberField,
  select: selectField,
  radio: radioField,
  checkbox: checkboxField,
  switch: checkboxField,
  custom: customField,
}

// Forms, prompts, steps -------------------------------------------------------------------------

const formRules = {
  fields: {
    type: 'Record<string, Field>',
    description: 'The fields, by name. The result has one value per name.',
    kind: { kind: 'record', values: field },
    required: true,
  },
  body: { type: 'Content', description: 'Content shown above the fields.', kind: content },
  schema: {
    type: 'StandardSchemaV1',
    description:
      'A Standard Schema (Zod, Valibot, ArkType…). Runs once every field passes its own checks; the result is its output.',
    kind: runtime,
  },
  validate: {
    type: '(values) => FormErrors | undefined | Promise<FormErrors | undefined>',
    description:
      'Cross-field checks after the schema. Return messages by field name, or one string for the whole form.',
    kind: fn,
  },
} as const satisfies OptionDocs

/** Dialog options a form does not take (it owns the body and the actions' handlers). */
const FORM_OMITS = ['body', 'onConfirm', 'onDeny', 'onClose', 'deny'] as const

export const formOptions = {
  ...omit(dialogOptions, FORM_OMITS),
  ...formRules,
  onSubmit: {
    type: '(output) => unknown',
    description:
      'Runs with the valid output while the confirm button shows progress. Return `false` to stay open; throw to show the error.',
    kind: fn,
  },
} as const satisfies Record<keyof FormOptions<Fields>, OptionDoc>

export const promptOptions = {
  ...omit(dialogOptions, FORM_OMITS),
  input: {
    type: 'Field',
    description: 'The field to ask with; the result is typed from it.',
    default: 'a text input',
    kind: field,
  },
  label: { type: 'Content', description: 'Field label.', kind: content },
  placeholder: { type: 'string', description: 'Placeholder text.', kind: string },
  value: { type: 'string', description: 'Initial value.', kind: string },
  required: { type: 'boolean', description: 'Must not be empty.', kind: boolean },
  validate: {
    type: '(value) => string | undefined | Promise<string | undefined>',
    description: 'Return a message to reject the value.',
    kind: fn,
  },
} as const satisfies Record<keyof PromptOptions, OptionDoc>

export const stepOptions = {
  ...formRules,
  ...pick(dialogOptions, ['title', 'description', 'icon', 'tone']),
  confirm: {
    type: 'string | ActionOptions | false',
    description: 'Label of the forward button.',
    default: '"Next", or "Confirm" on the last step',
    kind: action,
  },
} as const satisfies Record<keyof StepOptions, OptionDoc>

export const stepsOptions = {
  ...omit(dialogOptions, [...FORM_OMITS, 'title', 'description', 'icon', 'eyebrow']),
  confirm: {
    type: 'string | ActionOptions | false',
    description: "Label of the last step's button.",
    default: "the locale's Confirm",
    kind: action,
  },
} as const satisfies Record<keyof StepsOptions, OptionDoc>

// Configuration ---------------------------------------------------------------------------------

export const messageOptions = {
  ok: {
    type: 'string',
    description: 'Default confirm label of alert() and dialog().',
    default: "'OK'",
    kind: string,
  },
  confirm: {
    type: 'string',
    description: 'Confirm label of confirm() and the last step.',
    default: "'Confirm'",
    kind: string,
  },
  cancel: { type: 'string', description: 'Cancel label.', default: "'Cancel'", kind: string },
  close: {
    type: 'string',
    description: 'Accessible name of the close button.',
    default: "'Close'",
    kind: string,
  },
  loading: {
    type: 'string',
    description: 'Announced while a confirm action is pending.',
    default: "'Working…'",
    kind: string,
  },
  error: {
    type: 'string',
    description: 'Shown when a handler throws without a message.',
    kind: string,
  },
  notifications: {
    type: 'string',
    description: 'Accessible name of the toast region.',
    default: "'Notifications'",
    kind: string,
  },
  back: { type: 'string', description: 'steps(): previous step.', default: "'Back'", kind: string },
  next: { type: 'string', description: 'steps(): next step.', default: "'Next'", kind: string },
  step: {
    type: 'string',
    description: 'steps() progress. Placeholders: {current}, {total}.',
    default: "'Step {current} of {total}'",
    kind: string,
  },
  required: {
    type: 'string',
    description: 'A required custom field was left empty.',
    kind: string,
  },
  remove: {
    type: 'string',
    description: 'Remove button of a tag. Placeholder: {item}.',
    default: "'Remove {item}'",
    kind: string,
  },
  codeIncomplete: {
    type: 'string',
    description: 'A one-time code is missing characters. Placeholder: {length}.',
    kind: string,
  },
  rating: {
    type: 'string',
    description: 'Name of one rating option. Placeholders: {value}, {max}.',
    default: "'{value} of {max}'",
    kind: string,
  },
} as const satisfies Record<keyof Messages, OptionDoc>

export const toastConfigOptions = {
  position: {
    type: 'ToastPosition',
    description: 'Corner the stack lives in.',
    default: "'bottom-end'",
    kind: oneOf(...TOAST_POSITIONS),
  },
  max: {
    type: 'number',
    description: 'Toasts shown at once; the rest wait their turn.',
    default: '3',
    kind: number,
  },
  duration: {
    type: 'number',
    description: 'Milliseconds before a toast leaves on its own.',
    default: '4000',
    kind: number,
  },
} as const satisfies Record<keyof ToastConfig, OptionDoc>

export const configOptions = {
  target: {
    type: 'HTMLElement | (() => HTMLElement)',
    description: 'Where overlays are mounted.',
    default: 'document.body',
    kind: union(runtime, fn),
  },
  locale: {
    type: 'Partial<Messages>',
    description: 'Strings for built-in labels. Missing keys fall back to English.',
    kind: object(messageOptions),
  },
  theme: {
    type: "'auto' | 'light' | 'dark' | 'inherit'",
    description:
      "`auto` follows the OS, `light`/`dark` force a scheme, `inherit` uses the page's color-scheme.",
    default: "'auto'",
    kind: oneOf(...THEMES),
  },
  skin: {
    type: 'string',
    description: 'Visual skin, exposed as data-la-skin: solid, glass, minimal or a named theme.',
    default: "'solid'",
    kind: string,
  },
  injectStyles: {
    type: 'boolean',
    description: 'Set to `false` if you load lovely-alert/styles.css yourself.',
    default: 'true',
    kind: boolean,
  },
  scrollLock: {
    type: 'boolean',
    description: 'Stop the page behind a modal from scrolling.',
    default: 'true',
    kind: boolean,
  },
  toast: {
    type: 'ToastConfig',
    description: 'Defaults for toasts.',
    kind: object(toastConfigOptions),
  },
} as const satisfies Record<keyof LovelyConfig, OptionDoc>

// Theme -----------------------------------------------------------------------------------------

const token = (description: string): OptionDoc => ({
  type: 'string | { light: string; dark: string }',
  description,
  kind: union(
    string,
    object({
      light: {
        type: 'string',
        description: 'Value in the light scheme.',
        kind: string,
        required: true,
      },
      dark: {
        type: 'string',
        description: 'Value in the dark scheme.',
        kind: string,
        required: true,
      },
    }),
  ),
})

export const themeTokens = {
  font: token('Font family stack.'),
  accent: token('Primary action colour, and the neutral tone.'),
  onAccent: token('Text on top of `accent`.'),
  surface: token('Dialog and card background.'),
  onSurface: token('Main text colour.'),
  muted: token('Secondary text colour.'),
  border: token('Hairline borders.'),
  backdrop: token('The modal backdrop.'),
  focus: token('Focus ring colour.'),
  success: token('Success tone colour.'),
  danger: token('Danger tone colour.'),
  warning: token('Warning tone colour.'),
  info: token('Info tone colour.'),
  question: token('Question tone colour.'),
  onTone: token('Text on top of a tone colour (icon badges, the danger button).'),
  radius: token('Surface corner radius.'),
  radiusControl: token('Button and input corner radius.'),
  width: token('Default dialog width.'),
  shadow: token('Surface shadow.'),
  toastBg: token('Toast background.'),
  toastFg: token('Toast text colour.'),
  toastWidth: token('Toast card width.'),
} as const satisfies Record<keyof ThemeTokens, OptionDoc>

// Subpaths --------------------------------------------------------------------------------------

export const otpOptions = {
  label: fieldBase.label,
  hint: fieldBase.hint,
  required: { type: 'boolean', description: 'Must be filled.', default: 'true', kind: boolean },
  length: { type: 'number', description: 'Number of characters.', default: '6', kind: number },
  characters: {
    type: "'numeric' | 'alphanumeric'",
    description: 'Digits only, or letters and digits.',
    default: "'numeric'",
    kind: oneOf('numeric', 'alphanumeric'),
  },
  autoSubmit: {
    type: 'boolean',
    description: 'Submit the form as soon as the last character is typed or pasted.',
    default: 'false',
    kind: boolean,
  },
  validate: fieldBase.validate,
} as const satisfies Record<keyof OtpOptions, OptionDoc>

export const ratingOptions = {
  label: fieldBase.label,
  hint: fieldBase.hint,
  required: fieldBase.required,
  max: { type: 'number', description: 'Number of stars.', default: '5', kind: number },
  value: { type: 'number', description: 'Initial rating.', kind: number },
  validate: fieldBase.validate,
} as const satisfies Record<keyof RatingOptions, OptionDoc>

export const tagsOptions = {
  label: fieldBase.label,
  hint: fieldBase.hint,
  required: fieldBase.required,
  placeholder: { type: 'string', description: 'Placeholder text.', kind: string },
  value: {
    type: 'readonly string[]',
    description: 'Initial tags.',
    kind: { kind: 'array', items: string },
  },
  max: { type: 'number', description: 'Most tags allowed.', kind: number },
  validate: fieldBase.validate,
} as const satisfies Record<keyof TagsOptions, OptionDoc>

export const confettiOptions = {
  count: { type: 'number', description: 'Number of pieces.', default: '120', kind: number },
  duration: {
    type: 'number',
    description: 'Milliseconds before the last piece is gone.',
    default: '1800',
    kind: number,
  },
  colors: {
    type: 'readonly string[]',
    description: 'Piece colours.',
    kind: { kind: 'array', items: string },
  },
  origin: {
    type: '{ x: number; y: number }',
    description: 'Where the burst starts, as fractions of the viewport.',
    default: '{ x: 0.5, y: 0.35 }',
    kind: object({
      x: {
        type: 'number',
        description: '0 = left edge, 1 = right edge.',
        kind: number,
        required: true,
      },
      y: {
        type: 'number',
        description: '0 = top edge, 1 = bottom edge.',
        kind: number,
        required: true,
      },
    }),
  },
} as const satisfies Record<keyof ConfettiOptions, OptionDoc>

/** Attributes of `<lovely-dialog>` (lovely-alert/elements). */
export const elementAttributes = {
  heading: { type: 'string', description: 'The title.', kind: string },
  description: { type: 'string', description: 'Text under the title.', kind: string },
  tone: {
    type: 'Tone',
    description: 'Icon and accent; `danger` also makes it an alertdialog.',
    kind: oneOf(...TONES),
  },
  confirm: {
    type: 'string',
    description: 'Confirm label.',
    default: "the locale's OK",
    kind: string,
  },
  cancel: {
    type: 'string',
    description: 'Cancel label. Leave it out for no cancel button.',
    kind: string,
  },
  presentation: {
    type: "'auto' | 'dialog' | 'sheet'",
    description: 'Same as the dialog option.',
    kind: oneOf('auto', 'dialog', 'sheet'),
  },
  dismissible: {
    type: "'false'",
    description: 'Set to "false" to block Escape and backdrop clicks.',
    kind: oneOf('true', 'false'),
  },
} as const satisfies OptionDocs

// Sections and topics ---------------------------------------------------------------------------

export interface FunctionDoc {
  readonly name: string
  readonly signature: string
  readonly description: string
  /** The module it is imported from. */
  readonly from: string
}

export interface ReferenceSection {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly options: OptionDocs
}

export interface ReferenceTopic {
  readonly id: string
  readonly title: string
  readonly functions: readonly FunctionDoc[]
  readonly sections: readonly ReferenceSection[]
}

const section = (id: string, title: string, description: string, options: OptionDocs) => ({
  id,
  title,
  description,
  options,
})

export const sections = {
  dialog: section(
    'dialog',
    'DialogOptions',
    'Options of dialog(); alert() and confirm() take the same.',
    dialogOptions,
  ),
  action: section(
    'action',
    'ActionOptions',
    'An action given as an object instead of a label.',
    actionOptions,
  ),
  dismissible: section(
    'dismissible',
    'Dismissible',
    'Pick the implicit ways out one by one.',
    dismissibleOptions,
  ),
  toast: section(
    'toast',
    'ToastOptions',
    'Second argument of toast() and its tone shortcuts.',
    toastOptions,
  ),
  toastAction: section(
    'toastAction',
    'ToastAction',
    'The action button of a toast.',
    toastActionOptions,
  ),
  form: section(
    'form',
    'FormOptions',
    'Options of form(): dialog options plus the form rules.',
    formOptions,
  ),
  prompt: section(
    'prompt',
    'PromptOptions',
    'Options of prompt(): dialog options plus one field.',
    promptOptions,
  ),
  step: section('step', 'StepOptions', 'One step of steps().', stepOptions),
  steps: section('steps', 'StepsOptions', 'Second argument of steps().', stepsOptions),
  textField: section(
    'textField',
    'TextField',
    'A text input (the default when there is no `type`).',
    textField,
  ),
  textareaField: section('textareaField', 'TextareaField', 'Multi-line text.', textareaField),
  numberField: section(
    'numberField',
    'NumberField',
    'A number input or a range slider.',
    numberField,
  ),
  selectField: section('selectField', 'SelectField', 'A drop-down.', selectField),
  radioField: section('radioField', 'RadioField', 'A radio group.', radioField),
  checkboxField: section(
    'checkboxField',
    'CheckboxField',
    'A checkbox or a switch.',
    checkboxField,
  ),
  customField: section('customField', 'CustomField', 'A field you build yourself.', customField),
  config: section('config', 'LovelyConfig', 'configure() and createLovely().', configOptions),
  toastConfig: section(
    'toastConfig',
    'ToastConfig',
    'The `toast` key of the configuration.',
    toastConfigOptions,
  ),
  messages: section('messages', 'Messages', 'Built-in labels (the `locale` key).', messageOptions),
  theme: section(
    'theme',
    'ThemeTokens',
    'Tokens for defineTheme() and themeCss(); each maps to a --la-* property.',
    themeTokens,
  ),
  otp: section('otp', 'OtpOptions', 'otp() from lovely-alert/inputs.', otpOptions),
  rating: section('rating', 'RatingOptions', 'rating() from lovely-alert/inputs.', ratingOptions),
  tags: section('tags', 'TagsOptions', 'tags() from lovely-alert/inputs.', tagsOptions),
  confetti: section(
    'confetti',
    'ConfettiOptions',
    'confetti() from lovely-alert/effects.',
    confettiOptions,
  ),
  element: section(
    'element',
    '<lovely-dialog> attributes',
    'From lovely-alert/elements.',
    elementAttributes,
  ),
} as const satisfies Record<string, ReferenceSection>

export type SectionId = keyof typeof sections

const fnDoc = (name: string, signature: string, description: string, from = 'lovely-alert') => ({
  name,
  signature,
  description,
  from,
})

export const topics = {
  dialog: {
    id: 'dialog',
    title: 'Dialogs',
    functions: [
      fnDoc(
        'alert',
        'alert(input: Content | AlertOptions, description?: Content): Promise<void>',
        'A message with one acknowledging action.',
      ),
      fnDoc(
        'confirm',
        'confirm(input: Content | ConfirmOptions, description?: Content): Promise<boolean>',
        'Resolves `true` only when confirmed.',
      ),
      fnDoc(
        'dialog',
        'dialog<T>(options?: DialogOptions<T>): DialogHandle<T>',
        'Returns a handle: `result` (a promise of { status: confirmed | denied | dismissed }), `update(patch)`, `close(value)`, `dismiss(reason)`, `element`.',
      ),
      fnDoc(
        'html',
        'html(markup: string): MarkupContent',
        'Markup the browser sanitizes before insertion.',
      ),
      fnDoc(
        'trusted',
        'trusted(markup: string | TrustedHTML): MarkupContent',
        'Markup inserted as-is; only for values you control.',
      ),
    ],
    sections: [sections.dialog, sections.action, sections.dismissible],
  },
  toast: {
    id: 'toast',
    title: 'Toasts',
    functions: [
      fnDoc(
        'toast',
        'toast(title: Content, options?: ToastOptions): ToastHandle',
        'A pill, or a card with a description or action. The handle has `id`, `update(patch)`, `dismiss()`.',
      ),
      fnDoc(
        'toast.success / error / danger / warning / info / loading',
        'toast.success(title, options?): ToastHandle',
        'Tone shortcuts; `error` is `danger`; `loading` stays until updated.',
      ),
      fnDoc(
        'toast.promise',
        'toast.promise<T>(promise | () => promise, { loading, success, error }, options?): Promise<T>',
        'A loading toast that turns into success or error in place.',
      ),
      fnDoc('toast.dismiss', 'toast.dismiss(id?: string): void', 'Dismiss one toast, or all.'),
    ],
    sections: [sections.toast, sections.toastAction, sections.toastConfig],
  },
  form: {
    id: 'form',
    title: 'Forms',
    functions: [
      fnDoc(
        'form',
        'form(options: FormOptions): Promise<values | null>',
        'Several values at once, typed per field (or the schema output).',
      ),
    ],
    sections: [sections.form],
  },
  prompt: {
    id: 'prompt',
    title: 'Prompt',
    functions: [
      fnDoc(
        'prompt',
        'prompt(input: Content | PromptOptions): Promise<value | null>',
        'Ask for one value.',
      ),
    ],
    sections: [sections.prompt],
  },
  steps: {
    id: 'steps',
    title: 'Steps',
    functions: [
      fnDoc(
        'steps',
        'steps(list: StepOptions[], options?: StepsOptions): Promise<values[] | null>',
        'A multi-step form in one dialog.',
      ),
    ],
    sections: [sections.step, sections.steps],
  },
  fields: {
    id: 'fields',
    title: 'Form fields',
    functions: [],
    sections: [
      sections.textField,
      sections.textareaField,
      sections.numberField,
      sections.selectField,
      sections.radioField,
      sections.checkboxField,
      sections.customField,
    ],
  },
  config: {
    id: 'config',
    title: 'Configuration',
    functions: [
      fnDoc(
        'configure',
        'configure(config: LovelyConfig): void',
        'Change the defaults for overlays opened afterwards.',
      ),
      fnDoc(
        'createLovely',
        'createLovely(config?: LovelyConfig): Lovely',
        'An isolated instance with its own config and dialog stack.',
      ),
      fnDoc(
        'vi',
        "import vi from 'lovely-alert/locales/vi'",
        'Vietnamese labels; pass as `locale`.',
        'lovely-alert/locales/vi',
      ),
    ],
    sections: [sections.config, sections.toastConfig, sections.messages],
  },
  theme: {
    id: 'theme',
    title: 'Theming',
    functions: [
      fnDoc(
        'defineTheme',
        'defineTheme(tokens: ThemeTokens, options?: { name?: string }): string',
        'Apply tokens to the page and return the CSS. With a name, it applies where `skin` matches.',
      ),
      fnDoc(
        'themeCss',
        'themeCss(tokens: ThemeTokens, options?: { name?: string }): string',
        'The same CSS without applying it (pure, server-safe).',
      ),
    ],
    sections: [sections.theme],
  },
  inputs: {
    id: 'inputs',
    title: 'Rich inputs',
    functions: [
      fnDoc(
        'otp',
        'otp(options?: OtpOptions): CustomField<string>',
        'A one-time code input.',
        'lovely-alert/inputs',
      ),
      fnDoc(
        'rating',
        'rating(options?: RatingOptions): CustomField<number | null>',
        'Star rating.',
        'lovely-alert/inputs',
      ),
      fnDoc(
        'tags',
        'tags(options?: TagsOptions): CustomField<string[]>',
        'A tag input.',
        'lovely-alert/inputs',
      ),
    ],
    sections: [sections.otp, sections.rating, sections.tags],
  },
  effects: {
    id: 'effects',
    title: 'Effects',
    functions: [
      fnDoc(
        'confetti',
        'confetti(options?: ConfettiOptions): Promise<void>',
        'A canvas burst above everything; skipped with reduced motion.',
        'lovely-alert/effects',
      ),
      fnDoc(
        'chime',
        'chime(tone?: Tone, volume?: number): Promise<void>',
        'A short synthesized cue. Call it from a user gesture.',
        'lovely-alert/effects',
      ),
    ],
    sections: [sections.confetti],
  },
  elements: {
    id: 'elements',
    title: 'Custom elements',
    functions: [
      fnDoc(
        'lovely-dialog',
        "import 'lovely-alert/elements'",
        'Registers <lovely-dialog>. Open with <button commandfor="id" command="--open"> or element.show(); listen for `close`.',
        'lovely-alert/elements',
      ),
    ],
    sections: [sections.element],
  },
} as const satisfies Record<string, ReferenceTopic>

export type TopicId = keyof typeof topics
export const TOPIC_IDS = Object.keys(topics) as TopicId[]

/** What validateOptions() can check, and the section each one starts from. */
export const VALIDATION_KINDS = {
  dialog: dialogOptions,
  toast: toastOptions,
  form: formOptions,
  prompt: promptOptions,
  config: configOptions,
  theme: themeTokens,
} as const satisfies Record<string, OptionDocs>

export type ValidationKind = keyof typeof VALIDATION_KINDS
