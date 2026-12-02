import type { Content } from '../content'
import type { CustomField, FieldCheck } from '../form/types'
import { format } from '../i18n'
import inputsCss from '../styles/inputs.css?inline'

export interface OtpOptions {
  label?: Content
  hint?: Content
  /** Default: `true`. */
  required?: boolean
  /** Number of characters. Default: `6`. */
  length?: number
  /** `numeric` (default) or letters and digits. */
  characters?: 'numeric' | 'alphanumeric'
  /** Submit the form as soon as the last character is typed or pasted. Default: `false`. */
  autoSubmit?: boolean
  validate?: (value: string) => FieldCheck | Promise<FieldCheck>
}

/**
 * A one-time code input. One real `<input autocomplete="one-time-code">` sits on top of
 * the boxes, so paste, SMS autofill, password managers and screen readers all just work.
 */
export function otp(options: OtpOptions = {}): CustomField<string> {
  const length = Math.max(1, Math.floor(options.length ?? 6))
  const numeric = (options.characters ?? 'numeric') === 'numeric'
  const disallowed = numeric ? /[^0-9]/g : /[^0-9a-z]/gi
  const required = options.required ?? true

  return {
    type: 'custom',
    label: options.label,
    hint: options.hint,
    required,
    validate: options.validate,
    create(context) {
      context.adopt('inputs', inputsCss)
      const wrap = document.createElement('div')
      wrap.className = 'la-otp'
      wrap.style.setProperty('--la-otp-length', String(length))

      const input = document.createElement('input')
      input.className = 'la-otp-input'
      input.id = context.id
      input.name = context.name
      input.required = required
      input.maxLength = length
      input.inputMode = numeric ? 'numeric' : 'text'
      input.setAttribute('autocomplete', 'one-time-code')
      input.spellcheck = false
      input.setAttribute('autocapitalize', 'characters')
      input.setAttribute('aria-describedby', context.describedBy)

      const slots = document.createElement('div')
      slots.className = 'la-otp-slots'
      slots.setAttribute('aria-hidden', 'true')
      const boxes = Array.from({ length }, () => {
        const box = document.createElement('div')
        box.className = 'la-otp-slot'
        slots.append(box)
        return box
      })

      const paint = (): void => {
        const value = input.value
        const focused = document.activeElement === input
        const active = Math.min(value.length, length - 1)
        boxes.forEach((box, index) => {
          box.textContent = value[index] ?? ''
          box.toggleAttribute('data-la-filled', index < value.length)
          box.toggleAttribute('data-la-active', focused && index === active)
        })
      }
      // The caret always lives at the end, like the boxes suggest.
      const toEnd = (): void => {
        const end = input.value.length
        if (input.selectionStart !== end || input.selectionEnd !== end) {
          input.setSelectionRange(end, end)
        }
      }

      input.addEventListener('input', () => {
        const clean = input.value.replace(disallowed, '').toUpperCase().slice(0, length)
        if (clean !== input.value) input.value = clean
        toEnd()
        paint()
        if (options.autoSubmit && clean.length === length) input.form?.requestSubmit()
      })
      for (const type of ['focus', 'blur']) input.addEventListener(type, paint)
      for (const type of ['click', 'select', 'keyup']) input.addEventListener(type, toEnd)

      const initial = typeof context.initial === 'string' ? context.initial : ''
      input.value = initial.replace(disallowed, '').toUpperCase().slice(0, length)
      wrap.append(slots, input)
      paint()

      return {
        element: wrap,
        focusTarget: input,
        read: () => input.value,
        check() {
          const value = input.value
          if (value === '')
            return required ? input.validationMessage || context.messages.required : ''
          return value.length < length ? format(context.messages.codeIncomplete, { length }) : ''
        },
      }
    },
  }
}
