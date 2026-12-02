import type { Content } from '../content'
import type { CustomField, FieldCheck } from '../form/types'
import { format } from '../i18n'
import inputsCss from '../styles/inputs.css?inline'

export interface RatingOptions {
  label?: Content
  hint?: Content
  required?: boolean
  /** Number of stars. Default: `5`. */
  max?: number
  value?: number
  validate?: (value: number | null) => FieldCheck | Promise<FieldCheck>
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const STAR =
  'M12 3.4l2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L12 16.92l-5.3 2.79 1.01-5.9L3.42 9.63l5.93-.86z'

function star(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', STAR)
  svg.append(path)
  return svg
}

/**
 * Star rating built from native radio buttons: arrow keys, form reset and
 * screen readers behave as they would for any radio group.
 */
export function rating(options: RatingOptions = {}): CustomField<number | null> {
  const max = Math.max(1, Math.floor(options.max ?? 5))
  return {
    type: 'custom',
    label: options.label,
    hint: options.hint,
    required: options.required,
    validate: options.validate,
    create(context) {
      context.adopt('inputs', inputsCss)
      const wrap = document.createElement('div')
      wrap.className = 'la-rating'
      const initial = typeof context.initial === 'number' ? context.initial : options.value

      const radios: HTMLInputElement[] = []
      for (let value = 1; value <= max; value++) {
        const radio = document.createElement('input')
        radio.type = 'radio'
        radio.className = 'la-rating-input'
        radio.id = `${context.id}-${value}`
        radio.name = context.id
        radio.value = String(value)
        radio.required = options.required ?? false
        radio.checked = value === initial
        radio.setAttribute('aria-label', format(context.messages.rating, { value, max }))
        const label = document.createElement('label')
        label.className = 'la-rating-star'
        label.htmlFor = radio.id
        label.append(star())
        wrap.append(radio, label)
        radios.push(radio)
      }

      return {
        element: wrap,
        focusTarget: radios.find((radio) => radio.checked) ?? (radios[0] as HTMLInputElement),
        grouped: true,
        read() {
          const checked = radios.find((radio) => radio.checked)
          return checked ? Number(checked.value) : null
        },
        check: () => {
          const first = radios[0]
          return first && !first.checkValidity() ? first.validationMessage : ''
        },
      }
    },
  }
}
