import { setContent } from '../content'
import { adoptStyles, messages, type Scope } from '../scope'
import type {
  BuiltinField,
  ChoiceOption,
  Field,
  FieldCheck,
  FieldContext,
  FieldControl,
  Fields,
} from './types'

/** A mounted field, as the form runner sees it. */
export interface FieldRuntime {
  readonly name: string
  readonly element: HTMLElement
  focus(): void
  read(): unknown
  /** Built-in checks first, then the field's own `validate`. Resolves to a message or `''`. */
  check(): Promise<string>
  setError(message: string | null): void
}

let nextId = 0

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

/** Shared attributes for native controls. */
function prepare<E extends Control>(control: E, field: BuiltinField, context: FieldContext): E {
  control.id = context.id
  control.name = context.name
  control.required = field.required ?? false
  control.disabled = field.disabled ?? false
  control.setAttribute('aria-describedby', context.describedBy)
  return control
}

/** The browser's own verdict (localised by the browser), or `''` when valid. */
const nativeCheck = (control: Control): string =>
  control.checkValidity() ? '' : control.validationMessage

const normalizeOptions = (options: readonly (string | ChoiceOption)[]): ChoiceOption[] =>
  options.map((option) => (typeof option === 'string' ? { value: option, label: option } : option))

function textControl(
  field: Extract<BuiltinField, { type?: string; value?: string }> & { trim?: boolean },
  context: FieldContext,
  textarea: boolean,
): FieldControl<string> {
  const control = textarea ? el('textarea', 'la-input') : el('input', 'la-input')
  prepare(control, field, context)
  if (control instanceof HTMLInputElement) {
    control.type = field.type ?? 'text'
  } else if ('rows' in field && field.rows) {
    control.rows = field.rows
  }
  const initial = context.initial ?? field.value
  if (typeof initial === 'string') control.value = initial
  if ('placeholder' in field && field.placeholder) control.placeholder = field.placeholder
  if ('minLength' in field && field.minLength !== undefined) control.minLength = field.minLength
  if ('maxLength' in field && field.maxLength !== undefined) control.maxLength = field.maxLength
  if ('pattern' in field && field.pattern && control instanceof HTMLInputElement) {
    control.pattern = field.pattern
  }
  if ('autocomplete' in field && field.autocomplete) {
    control.setAttribute('autocomplete', field.autocomplete)
  }
  const trim = field.trim ?? true
  const read = (): string => (trim ? control.value.trim() : control.value)
  return {
    element: control,
    focusTarget: control,
    read,
    check: () => {
      // "   " passes the browser's `required` check, but is empty once trimmed.
      if (field.required && trim && control.value !== '' && read() === '') {
        return context.messages.required
      }
      return nativeCheck(control)
    },
  }
}

function builtin(field: BuiltinField, context: FieldContext): FieldControl<unknown> {
  switch (field.type) {
    case 'textarea':
      return textControl(field, context, true)

    case 'number':
    case 'range': {
      const control = prepare(el('input', 'la-input'), field, context)
      control.type = field.type
      for (const key of ['min', 'max', 'step'] as const) {
        if (field[key] !== undefined) control[key] = String(field[key])
      }
      if (field.placeholder) control.placeholder = field.placeholder
      const initial = context.initial ?? field.value
      if (typeof initial === 'number') control.valueAsNumber = initial
      const read = (): number | null => {
        if (control.value === '') return null
        return Number.isNaN(control.valueAsNumber) ? null : control.valueAsNumber
      }
      if (field.type === 'number') {
        return { element: control, focusTarget: control, read, check: () => nativeCheck(control) }
      }
      // A slider shows its value next to it.
      control.className = 'la-range-input'
      const wrap = el('div', 'la-range')
      const output = el('output', 'la-range-value')
      output.htmlFor.add(control.id)
      const paint = (): void => {
        output.textContent = control.value
      }
      control.addEventListener('input', paint)
      paint()
      wrap.append(control, output)
      return { element: wrap, focusTarget: control, read, check: () => nativeCheck(control) }
    }

    case 'select': {
      const control = prepare(el('select', 'la-input la-select'), field, context)
      if (field.placeholder !== undefined) {
        const placeholder = el('option')
        placeholder.value = ''
        placeholder.textContent = field.placeholder
        placeholder.disabled = true
        placeholder.selected = true
        control.append(placeholder)
      }
      for (const option of normalizeOptions(field.options)) {
        const node = el('option')
        node.value = option.value
        node.textContent = option.label
        node.disabled = option.disabled ?? false
        control.append(node)
      }
      const initial = context.initial ?? field.value
      if (typeof initial === 'string') control.value = initial
      return {
        element: control,
        focusTarget: control,
        read: () => control.value,
        check: () => nativeCheck(control),
      }
    }

    case 'radio': {
      const list = el('div', 'la-choices')
      const initial = context.initial ?? field.value
      const radios = normalizeOptions(field.options).map((option, index) => {
        const row = el('label', 'la-choice')
        const radio = el('input')
        radio.type = 'radio'
        radio.id = `${context.id}-${index}`
        // Unique per field, so two radio fields in one form never share a group.
        radio.name = context.id
        radio.value = option.value
        radio.required = field.required ?? false
        radio.disabled = (field.disabled ?? false) || (option.disabled ?? false)
        radio.checked = option.value === initial
        const text = el('span')
        text.textContent = option.label
        row.append(radio, text)
        list.append(row)
        return radio
      })
      const first = radios.find((radio) => radio.checked) ?? radios[0] ?? list
      return {
        element: list,
        focusTarget: first,
        grouped: true,
        read: () => radios.find((radio) => radio.checked)?.value ?? '',
        check: () => (radios[0] ? nativeCheck(radios[0]) : ''),
      }
    }

    case 'checkbox':
    case 'switch': {
      const control = prepare(
        el('input', field.type === 'switch' ? 'la-switch' : 'la-checkbox'),
        field,
        context,
      )
      control.type = 'checkbox'
      if (field.type === 'switch') {
        control.setAttribute('role', 'switch')
        control.setAttribute('switch', '')
      }
      control.checked = Boolean(context.initial ?? field.value)
      return {
        element: control,
        focusTarget: control,
        inline: true,
        read: () => control.checked,
        check: () => nativeCheck(control),
      }
    }

    default:
      return textControl(field, context, false)
  }
}

/** Build one field (label, hint, control, error) and return its runtime. */
export function mountField(
  scope: Scope,
  name: string,
  field: Field,
  initial: unknown,
  autofocus: boolean,
): FieldRuntime {
  const id = `la-field-${++nextId}`
  const hasHint = field.hint !== undefined && field.hint !== null && field.hint !== ''
  const context: FieldContext = {
    id,
    name,
    describedBy: hasHint ? `${id}-hint ${id}-error` : `${id}-error`,
    initial,
    messages: messages(scope),
    adopt: (key, css) => adoptStyles(scope, key, css),
  }
  const control = field.type === 'custom' ? field.create(context) : builtin(field, context)

  const wrapper = el(control.grouped ? 'fieldset' : 'div', 'la-field')
  wrapper.dataset.laField = name
  if (control.inline) wrapper.dataset.laInline = ''

  const hasLabel = field.label !== undefined && field.label !== null && field.label !== ''
  if (hasLabel) {
    const label = el(control.grouped ? 'legend' : 'label', 'la-label')
    if (label instanceof HTMLLabelElement) label.htmlFor = id
    setContent(label, field.label)
    wrapper.append(label)
  } else {
    // No label of its own: render.ts points it at the dialog title instead.
    control.focusTarget.setAttribute('data-la-label-from-title', '')
  }
  if (hasHint) {
    const hint = el('div', 'la-hint')
    hint.id = `${id}-hint`
    setContent(hint, field.hint)
    wrapper.append(hint)
  }
  if (control.grouped) wrapper.setAttribute('aria-describedby', context.describedBy)
  // Inline controls (checkbox, switch) come before their label.
  if (control.inline) wrapper.prepend(control.element)
  else wrapper.append(control.element)

  const error = el('div', 'la-field-error')
  error.id = `${id}-error`
  error.hidden = true
  wrapper.append(error)

  if (autofocus) control.focusTarget.autofocus = true

  const setError = (message: string | null): void => {
    error.textContent = message ?? ''
    error.hidden = !message
    wrapper.toggleAttribute('data-la-invalid', !!message)
    if (message) control.focusTarget.setAttribute('aria-invalid', 'true')
    else control.focusTarget.removeAttribute('aria-invalid')
  }
  // Once the person starts fixing a field, stop shouting at them about it.
  wrapper.addEventListener('input', () => setError(null))
  wrapper.addEventListener('change', () => setError(null))

  return {
    name,
    element: wrapper,
    focus: () => control.focusTarget.focus(),
    read: () => control.read(),
    async check() {
      const native = control.check()
      if (native) return native
      if (!field.validate) return ''
      const verdict: FieldCheck = await (field.validate as (value: unknown) => FieldCheck)(
        control.read(),
      )
      return verdict || ''
    },
    setError,
  }
}

/** Build every field of a form; the first one gets initial focus. */
export function mountFields(
  scope: Scope,
  fields: Fields,
  saved: Readonly<Record<string, unknown>> | undefined,
): { container: HTMLElement; runtimes: FieldRuntime[] } {
  const container = el('div', 'la-fields')
  const runtimes = Object.entries(fields).map(([name, field], index) =>
    mountField(scope, name, field, saved?.[name], index === 0),
  )
  container.append(...runtimes.map((runtime) => runtime.element))
  return { container, runtimes }
}
