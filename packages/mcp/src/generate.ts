// Code generation from a structured spec. Pure: no I/O, no model, same input → same output.
import { type Code, code, indentLines, literal, quote } from './literal.js'

export const FRAMEWORKS = ['vanilla', 'react', 'vue', 'svelte'] as const
export type Framework = (typeof FRAMEWORKS)[number]

export const GENERATE_KINDS = [
  'alert',
  'confirm',
  'dialog',
  'prompt',
  'form',
  'steps',
  'toast',
  'toast-promise',
] as const
export type GenerateKind = (typeof GENERATE_KINDS)[number]

export const FIELD_TYPES = [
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
  'textarea',
  'number',
  'range',
  'select',
  'radio',
  'checkbox',
  'switch',
  'otp',
  'rating',
  'tags',
] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'info' | 'question'

export interface FieldSpec {
  name: string
  type?: FieldType
  label?: string
  hint?: string
  placeholder?: string
  required?: boolean
  value?: string | number | boolean | string[]
  options?: (string | { value: string; label: string })[]
  min?: number
  max?: number
  step?: number
  minLength?: number
  maxLength?: number
  rows?: number
  /** otp(): number of characters. */
  length?: number
}

export interface StepSpec {
  title: string
  description?: string
  fields: FieldSpec[]
}

export interface GenerateSpec {
  kind: GenerateKind
  framework?: Framework
  title: string
  description?: string
  tone?: Tone
  confirmLabel?: string
  cancelLabel?: string
  denyLabel?: string
  presentation?: 'auto' | 'dialog' | 'sheet'
  /** Dialogs: auto-dismiss after ms. Toasts: how long it stays. */
  timer?: number
  /** Add an async onConfirm (dialog, confirm) or onSubmit (form) stub. */
  async?: boolean
  dismissible?: boolean
  fields?: FieldSpec[]
  steps?: StepSpec[]
  /** Toasts. */
  position?:
    | 'top-start'
    | 'top-center'
    | 'top-end'
    | 'bottom-start'
    | 'bottom-center'
    | 'bottom-end'
  actionLabel?: string
  skin?: string
  theme?: 'auto' | 'light' | 'dark' | 'inherit'
}

/** A JSON description of the call, for live previews (no functions, no imports). */
export interface PreviewCall {
  call: string
  args: unknown[]
}

export interface Generated {
  code: string
  language: 'js' | 'tsx' | 'vue' | 'svelte'
  framework: Framework
  /** Module specifiers imported by the code. */
  imports: string[]
  notes: string[]
  preview: PreviewCall
}

const CORE = 'lovely-alert'
const INPUTS = 'lovely-alert/inputs'

const mainModule = (framework: Framework): string =>
  framework === 'vanilla' ? CORE : `@lovely-alert/${framework}`

class Imports {
  readonly byModule = new Map<string, Set<string>>()
  add(module: string, name: string): void {
    const names = this.byModule.get(module) ?? new Set<string>()
    names.add(name)
    this.byModule.set(module, names)
  }
  lines(): string[] {
    return [...this.byModule].map(
      ([module, names]) => `import { ${[...names].sort().join(', ')} } from '${module}'`,
    )
  }
}

/** A field spec as the options object `form()` takes, plus its JSON twin for previews. */
function fieldValue(field: FieldSpec, imports: Imports): { source: unknown; json: unknown } {
  const { name: _name, type = 'text', length, ...rest } = field
  if (type === 'otp' || type === 'rating' || type === 'tags') {
    imports.add(INPUTS, type)
    const options: Record<string, unknown> = { ...rest }
    if (type === 'otp') {
      options.length = length
      delete options.placeholder
    }
    if (type !== 'tags') delete options.options
    return {
      source: code(`${type}(${literal(stripEmpty(options), 0)})`),
      json: { type, ...stripEmpty(options) },
    }
  }
  const options = stripEmpty({ ...(type === 'text' ? {} : { type }), ...rest })
  return { source: options, json: options }
}

function stripEmpty(object: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined))
}

function fieldsObject(
  fields: FieldSpec[],
  imports: Imports,
): { source: Record<string, unknown>; json: Record<string, unknown> } {
  const source: Record<string, unknown> = {}
  const json: Record<string, unknown> = {}
  for (const field of fields) {
    const built = fieldValue(field, imports)
    source[field.name] = built.source
    json[field.name] = built.json
  }
  return { source, json }
}

/** The options shared by every dialog kind. */
function dialogOptions(
  spec: GenerateSpec,
  defaults: { cancel?: boolean } = {},
): Record<string, unknown> {
  return stripEmpty({
    title: spec.title,
    description: spec.description,
    tone: spec.tone && spec.tone !== 'neutral' ? spec.tone : undefined,
    confirm: spec.confirmLabel,
    deny: spec.denyLabel,
    cancel: spec.cancelLabel ?? (defaults.cancel ? 'Cancel' : undefined),
    presentation: spec.presentation && spec.presentation !== 'auto' ? spec.presentation : undefined,
    timer: spec.timer,
    dismissible: spec.dismissible === false ? false : undefined,
    skin: spec.skin,
    theme: spec.theme,
  })
}

const withCode = (options: Record<string, unknown>, extra: Record<string, Code>) => ({
  ...options,
  ...extra,
})

/** The statements of the handler, in plain JavaScript. */
function body(
  spec: GenerateSpec,
  imports: Imports,
  main: string,
  notes: string[],
): { lines: string; preview: PreviewCall } {
  const fields = spec.fields ?? []
  switch (spec.kind) {
    case 'alert': {
      imports.add(main, 'alert')
      const options = dialogOptions(spec)
      const simple = Object.keys(options).every((key) => key === 'title' || key === 'description')
      const args = simple
        ? [spec.title, ...(spec.description ? [spec.description] : [])]
            .map((text) => quote(text))
            .join(', ')
        : literal(options, 0)
      return { lines: `await alert(${args})`, preview: { call: 'alert', args: [options] } }
    }
    case 'confirm': {
      imports.add(main, 'confirm')
      const options = dialogOptions(spec)
      const source = spec.async
        ? withCode(options, {
            onConfirm: code(
              'async () => {\n  // Runs while the button shows progress; throw to show an error.\n}',
            ),
          })
        : options
      return {
        lines: `const ok = await confirm(${literal(source, 0)})\nif (ok) {\n  // The user confirmed.\n}`,
        preview: { call: 'confirm', args: [options] },
      }
    }
    case 'dialog': {
      imports.add(main, 'dialog')
      const options = dialogOptions(spec)
      const source = spec.async
        ? withCode(options, {
            onConfirm: code(
              'async () => {\n  // Runs while the button shows progress. Return a value to resolve with,\n  // false to stay open, or throw to show the error in the dialog.\n}',
            ),
          })
        : options
      return {
        lines: `const result = await dialog(${literal(source, 0)}).result\nif (result.status === 'confirmed') {\n  // The user confirmed.\n}`,
        preview: { call: 'dialog', args: [options] },
      }
    }
    case 'prompt': {
      imports.add(main, 'prompt')
      const [first, ...others] = fields
      if (others.length > 0)
        notes.push(
          'prompt() asks for one value; only the first field was used. Use kind "form" for several.',
        )
      const input = first ? fieldValue(first, imports) : undefined
      const options = stripEmpty({ ...dialogOptions(spec), input: input?.source })
      const json = stripEmpty({ ...dialogOptions(spec), input: input?.json })
      return {
        lines: `const value = await prompt(${literal(options, 0)})\nif (value !== null) {\n  console.log(value)\n}`,
        preview: { call: 'prompt', args: [json] },
      }
    }
    case 'form': {
      imports.add(main, 'form')
      if (fields.length === 0) notes.push('No fields were given; add some under `fields`.')
      const built = fieldsObject(fields, imports)
      const options = { ...dialogOptions(spec), fields: built.source }
      const source = spec.async
        ? withCode(options, {
            onSubmit: code(
              'async (values) => {\n  // Save the values; throw to show an error, return false to stay open.\n}',
            ),
          })
        : options
      return {
        lines: `const values = await form(${literal(source, 0)})\nif (values) {\n  console.log(values)\n}`,
        preview: { call: 'form', args: [{ ...dialogOptions(spec), fields: built.json }] },
      }
    }
    case 'steps': {
      imports.add(main, 'steps')
      const list = spec.steps?.length
        ? spec.steps
        : [{ title: spec.title, description: spec.description, fields }]
      if (!spec.steps?.length)
        notes.push('No `steps` were given; generated a single step from title and fields.')
      const source = list.map((step) =>
        stripEmpty({
          title: step.title,
          description: step.description,
          fields: fieldsObject(step.fields, imports).source,
        }),
      )
      const json = list.map((step) =>
        stripEmpty({
          title: step.title,
          description: step.description,
          fields: fieldsObject(step.fields, imports).json,
        }),
      )
      const options = stripEmpty({
        confirm: spec.confirmLabel,
        presentation:
          spec.presentation && spec.presentation !== 'auto' ? spec.presentation : undefined,
        skin: spec.skin,
        theme: spec.theme,
      })
      const second = Object.keys(options).length ? `, ${literal(options, 0)}` : ''
      return {
        lines: `const answers = await steps(${literal(source, 0)}${second})\nif (answers) {\n  console.log(answers) // one object per step\n}`,
        preview: { call: 'steps', args: [json, options] },
      }
    }
    case 'toast': {
      imports.add(main, 'toast')
      const tone = spec.tone ?? 'neutral'
      const method =
        tone === 'neutral'
          ? 'toast'
          : tone === 'question'
            ? 'toast'
            : `toast.${tone === 'danger' ? 'error' : tone}`
      const options = stripEmpty({
        description: spec.description,
        tone: tone === 'question' ? 'question' : undefined,
        position: spec.position,
        duration: spec.timer,
      })
      const source = spec.actionLabel
        ? {
            ...options,
            action: {
              label: spec.actionLabel,
              onClick: code('() => {\n  // Handle the action.\n}'),
            },
          }
        : options
      const json = spec.actionLabel ? { ...options, action: { label: spec.actionLabel } } : options
      const second = Object.keys(source).length ? `, ${literal(source, 0)}` : ''
      return {
        lines: `${method}(${quote(spec.title)}${second})`,
        preview: { call: method, args: [spec.title, json] },
      }
    }
    case 'toast-promise': {
      imports.add(main, 'toast')
      const messages = {
        loading: spec.title,
        success: spec.description ?? 'Done',
        // biome-ignore lint/suspicious/noTemplateCurlyInString: generated source containing a template literal.
        error: code('(error) => `Failed: ${String(error)}`'),
      }
      const options = stripEmpty({ position: spec.position })
      const second = Object.keys(options).length ? `, ${literal(options, 0)}` : ''
      return {
        lines: `const work = async () => {\n  // Your async work, e.g. await fetch('/api/save', { method: 'POST' })\n}\nawait toast.promise(work, ${literal(messages, 0)}${second})`,
        preview: {
          call: 'toast.promise',
          args: [
            { loading: spec.title, success: spec.description ?? 'Done', error: 'Failed' },
            options,
          ],
        },
      }
    }
  }
}

const BUTTON_LABEL: Record<GenerateKind, string> = {
  alert: 'Show message',
  confirm: 'Open confirmation',
  dialog: 'Open dialog',
  prompt: 'Ask',
  form: 'Open form',
  steps: 'Start',
  toast: 'Show toast',
  'toast-promise': 'Run',
}

const componentName = (kind: GenerateKind): string =>
  `${kind
    .split('-')
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join('')}Button`

/**
 * Generate LovelyAlert code for a dialog, form or toast. Vanilla code is plain JavaScript (a
 * click handler); React, Vue and Svelte get a small component whose button runs the same
 * imperative call, imported from the framework package. Pure.
 */
export function generateCode(spec: GenerateSpec): Generated {
  const framework = spec.framework ?? 'vanilla'
  const imports = new Imports()
  const notes: string[] = []
  const main = mainModule(framework)
  const { lines, preview } = body(spec, imports, main, notes)
  const importLines = imports.lines().join('\n')
  const label = BUTTON_LABEL[spec.kind]
  let source: string
  let language: Generated['language']
  switch (framework) {
    case 'vanilla':
      language = 'js'
      source = `${importLines}\n\n// Opened from a click, the dialog grows out of the button that was pressed.\ndocument.querySelector('#open')?.addEventListener('click', async () => {\n${indentLines(lines, 2)}\n})\n`
      break
    case 'react':
      language = 'tsx'
      source = `${importLines}\n\nexport function ${componentName(spec.kind)}() {\n  async function handleClick() {\n${indentLines(lines, 4)}\n  }\n\n  return (\n    <button type="button" onClick={handleClick}>\n      ${label}\n    </button>\n  )\n}\n`
      break
    case 'vue':
      language = 'vue'
      source = `<script setup lang="ts">\n${importLines}\n\nasync function open() {\n${indentLines(lines, 2)}\n}\n</script>\n\n<template>\n  <button type="button" @click="open">${label}</button>\n</template>\n`
      break
    case 'svelte':
      language = 'svelte'
      source = `<script lang="ts">\n${indentLines(importLines, 2)}\n\n  async function open() {\n${indentLines(lines, 4)}\n  }\n</script>\n\n<button type="button" onclick={open}>${label}</button>\n`
      break
  }
  if (framework !== 'vanilla') {
    notes.push(
      `${main} re-exports the core imperative API, so the call is the same as in plain JavaScript.`,
    )
  }
  return {
    code: source,
    language,
    framework,
    imports: [...imports.byModule.keys()],
    notes,
    preview,
  }
}
