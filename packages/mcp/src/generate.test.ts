import { validateOptions } from '@lovely-alert/catalog'
import { describe, expect, it } from 'vitest'
import {
  FRAMEWORKS,
  GENERATE_KINDS,
  type GenerateKind,
  type GenerateSpec,
  generateCode,
} from './generate.js'

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  body: string,
) => () => Promise<unknown>

/** Parse vanilla output as JavaScript: everything but the import lines must compile. */
function parses(code: string): void {
  const body = code
    .split('\n')
    .filter((line) => !line.startsWith('import '))
    .join('\n')
  new AsyncFunction(body)
}

const fields: GenerateSpec['fields'] = [
  { name: 'email', type: 'email', label: 'Email', required: true },
  {
    name: 'role',
    type: 'select',
    label: 'Role',
    options: ['Viewer', { value: 'editor', label: 'Editor' }],
  },
  { name: 'notify', type: 'switch', label: 'Notify them' },
  { name: 'code', type: 'otp', length: 6 },
]

const spec = (kind: GenerateKind): GenerateSpec => ({
  kind,
  title: 'Invite a teammate',
  description: 'They get an email.',
  tone: 'info',
  confirmLabel: 'Send',
  fields: kind === 'prompt' ? [{ name: 'email', type: 'email', label: 'Email' }] : fields,
  steps:
    kind === 'steps'
      ? [
          { title: 'Account', fields: [{ name: 'email', type: 'email', required: true }] },
          { title: 'Team', fields: [{ name: 'size', type: 'radio', options: ['1-5', '6+'] }] },
        ]
      : undefined,
  actionLabel: kind === 'toast' ? 'Undo' : undefined,
  async: kind === 'dialog' || kind === 'form',
})

const MAIN_CALL: Record<GenerateKind, RegExp> = {
  alert: /await alert\(/,
  confirm: /await confirm\(/,
  dialog: /await dialog\([\s\S]*\)\.result/,
  prompt: /await prompt\(/,
  form: /await form\(/,
  steps: /await steps\(/,
  toast: /toast\.info\(/,
  'toast-promise': /await toast\.promise\(work, /,
}

describe('generateCode', () => {
  for (const kind of GENERATE_KINDS) {
    for (const framework of FRAMEWORKS) {
      it(`${kind} / ${framework}`, () => {
        const result = generateCode({ ...spec(kind), framework })
        const main = framework === 'vanilla' ? 'lovely-alert' : `@lovely-alert/${framework}`
        expect(result.framework).toBe(framework)
        expect(result.imports[0]).toBe(main)
        expect(result.code).toContain(`from '${main}'`)
        expect(result.code).toMatch(MAIN_CALL[kind])
        expect(result.code).not.toContain("from 'lovely-alert'\n".repeat(2))
        if (kind === 'form' || kind === 'steps') {
          if (kind === 'form') expect(result.code).toContain("from 'lovely-alert/inputs'")
          expect(result.code).toContain("type: 'email'")
        }
        if (framework === 'vanilla') {
          expect(result.language).toBe('js')
          parses(result.code)
        }
        if (framework === 'react')
          expect(result.code).toMatch(/export function \w+Button\(\)[\s\S]*onClick=\{handleClick\}/)
        if (framework === 'vue')
          expect(result.code).toMatch(/<script setup lang="ts">[\s\S]*@click="open"/)
        if (framework === 'svelte')
          expect(result.code).toMatch(/<script lang="ts">[\s\S]*onclick=\{open\}/)
      })
    }
  }

  it('produces preview calls whose options pass validation', () => {
    const check = (
      kind: GenerateKind,
      validation: Parameters<typeof validateOptions>[0],
      argIndex = 0,
    ) => {
      const { preview } = generateCode({ ...spec(kind), actionLabel: undefined })
      const result = validateOptions(validation, preview.args[argIndex])
      expect(
        result.issues.filter((issue) => issue.severity === 'error'),
        kind,
      ).toEqual([])
    }
    check('alert', 'dialog')
    check('confirm', 'dialog')
    check('dialog', 'dialog')
    check('prompt', 'prompt')
    check('toast', 'toast', 1)
    // Custom inputs (otp) are code-only: the preview describes them by type for the view to build.
    const form = generateCode({
      ...spec('form'),
      fields: fields?.filter((field) => field.type !== 'otp'),
    })
    expect(validateOptions('form', form.preview.args[0]).valid).toBe(true)
  })

  it('keeps user text inside string literals', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: user text that looks like a template on purpose.
    const title = 'It\'s `${alert(1)}` \\ "quoted"\nnext line '
    const result = generateCode({ kind: 'alert', title, tone: 'warning' })
    parses(result.code)
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the expected source text.
    expect(result.code).toContain("'It\\'s `${alert(1)}` \\\\ \"quoted\"\\nnext line\\u2028'")
  })

  it('quotes field names that are not identifiers', () => {
    const result = generateCode({ kind: 'form', title: 'x', fields: [{ name: 'first name' }] })
    expect(result.code).toContain("'first name': {}")
    parses(result.code)
  })

  it('notes what it had to assume', () => {
    expect(generateCode({ kind: 'form', title: 'x' }).notes.join(' ')).toMatch(/No fields/)
    expect(
      generateCode({ kind: 'steps', title: 'x', fields: [{ name: 'a' }] }).notes.join(' '),
    ).toMatch(/single step/)
    expect(generateCode({ kind: 'alert', title: 'x', framework: 'react' }).notes.join(' ')).toMatch(
      /re-exports/,
    )
  })

  it('uses the shortest form for a plain alert and tone shortcuts for toasts', () => {
    expect(generateCode({ kind: 'alert', title: 'Saved', description: 'Done.' }).code).toContain(
      "await alert('Saved', 'Done.')",
    )
    expect(generateCode({ kind: 'toast', title: 'Oops', tone: 'danger' }).code).toContain(
      "toast.error('Oops')",
    )
    expect(generateCode({ kind: 'toast', title: 'Hm', tone: 'question' }).code).toContain(
      "toast('Hm', { tone: 'question' })",
    )
  })
})
