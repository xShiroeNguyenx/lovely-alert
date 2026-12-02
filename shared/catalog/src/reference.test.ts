import { describe, expect, it } from 'vitest'
import { referenceMarkdown } from './markdown.js'
import {
  dialogOptions,
  fieldTypes,
  formOptions,
  type OptionKind,
  sections,
  stepsOptions,
  TEXT_TYPES,
  TOPIC_IDS,
  topics,
} from './reference.js'
import { didYouMean, validateOptions } from './validate.js'

const KINDS = new Set([
  'string',
  'number',
  'boolean',
  'enum',
  'content',
  'function',
  'runtime',
  'object',
  'record',
  'array',
  'union',
  'field',
  'any',
])

function walk(kind: OptionKind, visit: (kind: OptionKind) => void): void {
  visit(kind)
  if (kind.kind === 'object') for (const doc of Object.values(kind.fields)) walk(doc.kind, visit)
  if (kind.kind === 'record') walk(kind.values, visit)
  if (kind.kind === 'array') walk(kind.items, visit)
  if (kind.kind === 'union') for (const member of kind.of) walk(member, visit)
}

describe('reference', () => {
  it('documents every option with a type, a description and a known kind', () => {
    for (const section of Object.values(sections)) {
      expect(Object.keys(section.options).length, section.id).toBeGreaterThan(0)
      for (const [name, doc] of Object.entries(section.options)) {
        expect(doc.type.length, `${section.id}.${name}`).toBeGreaterThan(0)
        expect(doc.description.length, `${section.id}.${name}`).toBeGreaterThan(3)
        walk(doc.kind, (kind) => expect(KINDS, `${section.id}.${name}`).toContain(kind.kind))
      }
    }
  })

  it('derives forms and steps from dialog options without the parts they own', () => {
    expect(formOptions).not.toHaveProperty('onConfirm')
    expect(formOptions).not.toHaveProperty('deny')
    expect(formOptions).toHaveProperty('fields')
    expect(formOptions).toHaveProperty('title', dialogOptions.title)
    expect(stepsOptions).not.toHaveProperty('title')
    expect(stepsOptions).toHaveProperty('presentation')
  })

  it('knows every field type', () => {
    for (const type of [
      ...TEXT_TYPES,
      'textarea',
      'number',
      'range',
      'select',
      'radio',
      'checkbox',
      'switch',
      'custom',
    ]) {
      expect(fieldTypes[type], type).toBeDefined()
    }
  })

  it('renders every topic as Markdown', () => {
    for (const id of TOPIC_IDS) {
      const markdown = referenceMarkdown(id)
      expect(markdown).toContain(`## ${topics[id].title}`)
    }
    const all = referenceMarkdown('all')
    expect(all).toContain('| `onConfirm` |')
    expect(all).toContain('| `toastWidth` |')
  })
})

describe('didYouMean', () => {
  it('maps names from other libraries and fixes typos', () => {
    const dialog = Object.keys(dialogOptions)
    expect(didYouMean('text', dialog)).toBe('description')
    expect(didYouMean('confirmButtonText', dialog)).toBe('confirm')
    expect(didYouMean('titel', dialog)).toBe('title')
    expect(didYouMean('Tone', dialog)).toBe('tone')
    expect(didYouMean('closebutton', dialog)).toBe('closeButton')
    expect(didYouMean('zzzzzz', dialog)).toBeUndefined()
  })
})

describe('validateOptions', () => {
  it('accepts valid options', () => {
    expect(
      validateOptions('dialog', {
        title: 'Delete?',
        tone: 'danger',
        confirm: { label: 'Delete', variant: 'danger' },
        cancel: 'Cancel',
        dismissible: { escape: true, outside: false },
        presentation: 'sheet',
      }),
    ).toEqual({ valid: true, issues: [] })
    expect(
      validateOptions('toast', { description: 'x', position: 'top-center', duration: 3000 }).valid,
    ).toBe(true)
    expect(
      validateOptions('theme', { accent: { light: '#000', dark: '#fff' }, radius: '12px' }).valid,
    ).toBe(true)
  })

  it('suggests names for unknown keys and values for bad enums', () => {
    const result = validateOptions('dialog', { titel: 'x', tone: 'error', text: 'y' })
    expect(result.valid).toBe(false)
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'titel', suggestion: 'title' }),
        expect.objectContaining({ path: 'text', suggestion: 'description' }),
        expect.objectContaining({
          path: 'tone',
          message: expect.stringContaining('expected one of'),
        }),
      ]),
    )
  })

  it('finds mistakes deep inside forms', () => {
    const result = validateOptions('form', {
      title: 'Sign up',
      fields: {
        email: { type: 'emial', label: 'Email' },
        plan: { type: 'select', label: 'Plan', options: ['a', { value: 'b', lable: 'B' }] },
        age: { type: 'number', min: '18' },
        agree: { type: 'checkbox', vaule: true },
      },
    })
    expect(result.valid).toBe(false)
    const byPath = Object.fromEntries(result.issues.map((issue) => [issue.path, issue]))
    expect(byPath['fields.email.type']?.suggestion).toBe('email')
    expect(byPath['fields.plan.options[1].lable']?.suggestion).toBe('label')
    expect(byPath['fields.plan.options[1].label']?.message).toMatch(/required/)
    expect(byPath['fields.age.min']?.message).toMatch(/Expected a number, got string/)
    expect(byPath['fields.agree.vaule']?.suggestion).toBe('value')
  })

  it('points at nested objects inside unions', () => {
    const result = validateOptions('dialog', {
      confirm: { lable: 'Go' },
      dismissible: { esc: false },
    })
    const paths = result.issues.map((issue) => issue.path)
    expect(paths).toEqual(
      expect.arrayContaining(['confirm.lable', 'confirm.label', 'dismissible.esc']),
    )
  })

  it('warns about code-only options instead of failing', () => {
    const result = validateOptions('dialog', { title: 'x', onConfirm: 'async () => save()' })
    expect(result.valid).toBe(true)
    expect(result.issues[0]).toMatchObject({ path: 'onConfirm', severity: 'warning' })
  })

  it('checks config and theme values', () => {
    expect(validateOptions('config', { toast: { postion: 'top-end' } }).issues[0]?.suggestion).toBe(
      'position',
    )
    expect(validateOptions('config', { locale: { cancle: 'Huỷ' } }).issues[0]?.suggestion).toBe(
      'cancel',
    )
    const theme = validateOptions('theme', {
      accent: 'red; } body { display: none',
      primary: '#000',
    })
    expect(theme.valid).toBe(false)
    expect(theme.issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(['accent', 'primary']),
    )
    expect(theme.issues.find((issue) => issue.path === 'primary')?.suggestion).toBe('accent')
  })

  it('rejects something that is not an object', () => {
    expect(validateOptions('toast', 'hello').valid).toBe(false)
  })
})
