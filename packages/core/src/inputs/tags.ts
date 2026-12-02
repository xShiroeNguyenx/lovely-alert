import type { Content } from '../content'
import type { CustomField, FieldCheck } from '../form/types'
import { format } from '../i18n'
import inputsCss from '../styles/inputs.css?inline'

export interface TagsOptions {
  label?: Content
  hint?: Content
  required?: boolean
  placeholder?: string
  value?: readonly string[]
  /** Stop accepting tags after this many. */
  max?: number
  validate?: (value: string[]) => FieldCheck | Promise<FieldCheck>
}

/** Split typed or pasted text into clean, distinct tags. Pure. */
export function splitTags(
  text: string,
  existing: readonly string[],
  max = Number.POSITIVE_INFINITY,
): string[] {
  const next = [...existing]
  for (const part of text.split(/[,\n]/)) {
    const tag = part.trim()
    if (!tag || next.includes(tag) || next.length >= max) continue
    next.push(tag)
  }
  return next
}

/** Free-form tags: Enter or comma adds one, Backspace on an empty field removes the last. */
export function tags(options: TagsOptions = {}): CustomField<string[]> {
  return {
    type: 'custom',
    label: options.label,
    hint: options.hint,
    required: options.required,
    validate: options.validate,
    create(context) {
      context.adopt('inputs', inputsCss)
      const initial = Array.isArray(context.initial) ? (context.initial as string[]) : options.value
      let items = splitTags((initial ?? []).join(','), [], options.max)

      const wrap = document.createElement('div')
      wrap.className = 'la-tags'
      const list = document.createElement('ul')
      list.className = 'la-tag-list'
      const input = document.createElement('input')
      input.className = 'la-tags-input'
      input.id = context.id
      input.name = context.name
      input.enterKeyHint = 'enter'
      input.setAttribute('aria-describedby', context.describedBy)
      if (options.placeholder) input.placeholder = options.placeholder

      const paint = (): void => {
        list.replaceChildren(
          ...items.map((item) => {
            const chip = document.createElement('li')
            chip.className = 'la-tag'
            const text = document.createElement('span')
            text.textContent = item
            const remove = document.createElement('button')
            remove.type = 'button'
            remove.className = 'la-tag-remove'
            remove.textContent = '×'
            remove.setAttribute('aria-label', format(context.messages.remove, { item }))
            remove.addEventListener('click', () => {
              items = items.filter((other) => other !== item)
              paint()
              input.focus()
              // Let the form clear a stale "required" error.
              wrap.dispatchEvent(new Event('input', { bubbles: true }))
            })
            chip.append(text, remove)
            return chip
          }),
        )
        list.hidden = items.length === 0
        input.disabled = options.max !== undefined && items.length >= options.max
      }
      const commit = (): boolean => {
        if (!input.value.trim()) return false
        items = splitTags(input.value, items, options.max)
        input.value = ''
        paint()
        return true
      }

      input.addEventListener('keydown', (event) => {
        // Enter adds the tag; with nothing typed it falls through and submits the form.
        if ((event.key === 'Enter' || event.key === ',') && commit()) event.preventDefault()
        else if (event.key === ',') event.preventDefault()
        else if (event.key === 'Backspace' && input.value === '' && items.length > 0) {
          items = items.slice(0, -1)
          paint()
        }
      })
      input.addEventListener('paste', (event) => {
        const text = event.clipboardData?.getData('text') ?? ''
        if (!/[,\n]/.test(text)) return
        event.preventDefault()
        items = splitTags(text, items, options.max)
        paint()
      })
      input.addEventListener('blur', commit)
      // Clicking the empty part of the box focuses the text field.
      wrap.addEventListener('pointerdown', (event) => {
        if (event.target === wrap || event.target === list) {
          event.preventDefault()
          input.focus()
        }
      })

      wrap.append(list, input)
      paint()

      return {
        element: wrap,
        focusTarget: input,
        read() {
          // Text still being typed counts, so nothing is lost on submit.
          return input.value.trim() ? splitTags(input.value, items, options.max) : [...items]
        },
        check() {
          const empty = items.length === 0 && !input.value.trim()
          return options.required && empty ? context.messages.required : ''
        },
      }
    },
  }
}
