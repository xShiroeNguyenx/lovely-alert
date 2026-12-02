import { describe, expect, it } from 'vitest'
import { migrateFrom0x } from './migrate.js'

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  body: string,
) => unknown
const parses = (code: string): void => {
  new AsyncFunction(code.replace(/^import .*$/gm, ''))
}

describe('migrateFrom0x', () => {
  it('converts the tone shortcuts to alert() and rewrites the import', () => {
    const { code, changes } = migrateFrom0x(
      "import { la } from 'lovely-alert'\n\nawait la.success('Saved', 'Your profile is up to date.')\nla.error('Oops')",
    )
    expect(code).toContain("import { alert } from 'lovely-alert'")
    expect(code).toContain(
      "alert({ title: 'Saved', description: 'Your profile is up to date.', tone: 'success' })",
    )
    expect(code).toContain("alert({ title: 'Oops', tone: 'danger' })")
    expect(code).not.toMatch(/\bla\./)
    expect(changes).toHaveLength(2)
    parses(code)
  })

  it('converts la.open / la.fire options', () => {
    const { code, notes } = migrateFrom0x(`import { la } from 'lovely-alert'
const result = await la.fire({
  title: 'Delete file?',
  text: 'This cannot be undone.',
  icon: 'warning',
  buttons: { confirm: 'Delete', cancel: { text: 'Keep' } },
  allowOutsideClick: false,
  timer: 5000,
  width: 480,
  backdrop: 'rgba(0,0,0,.6)',
  preConfirm: async () => api.delete(),
})
if (result.confirmed) done()`)
    expect(code).toContain("import { dialog } from 'lovely-alert'")
    expect(code).toContain("title: 'Delete file?'")
    expect(code).toContain("description: 'This cannot be undone.'")
    expect(code).toContain("tone: 'warning'")
    expect(code).toContain("confirm: 'Delete'")
    expect(code).toContain("cancel: 'Keep'")
    expect(code).toContain('timer: 5000')
    expect(code).toContain("width: '480px'")
    expect(code).toContain('onConfirm: async () => api.delete()')
    expect(code).toContain('dismissible: { outside: false }')
    expect(code).toContain(').result')
    expect(notes.join('\n')).toMatch(/result\.status === "confirmed"/)
    expect(notes.join('\n')).toMatch(/backdrop/)
    parses(code)
  })

  it('converts confirm, prompt and toasts', () => {
    const { code, notes } = migrateFrom0x(`import { la } from 'lovely-alert'
if (await la.confirm('Delete project?', { confirmText: 'Delete', danger: true })) {
  la.toast.success('Deleted', { timer: 2000, position: 'top' })
}
const email = await la.prompt('Your email', { input: 'email', placeholder: 'user@example.com' })
la.toast.show('Hello')`)
    expect(code).toContain("import { confirm, prompt, toast } from 'lovely-alert'")
    expect(code).toContain(
      "confirm({ title: 'Delete project?', confirm: 'Delete', tone: 'danger' })",
    )
    expect(code).toContain("toast.success('Deleted', { duration: 2000, position: 'top-center' })")
    expect(code).toContain(
      "prompt({ title: 'Your email', placeholder: 'user@example.com', input: { type: 'email' } })",
    )
    expect(code).toContain("toast('Hello')")
    expect(notes.join('\n')).toMatch(/handle/)
    parses(code)
  })

  it('turns a builder chain into one dialog() call', () => {
    const { code } = migrateFrom0x(
      "import { la } from 'lovely-alert'\nawait la.build().title('Hi').text('There').icon('error').confirmButton('OK').draggable().show()",
    )
    expect(code).toContain(
      "dialog({ title: 'Hi', description: 'There', tone: 'danger', confirm: 'OK' }).result",
    )
    parses(code)
  })

  it('turns chain, theme, locale and confetti into their 1.0 forms', () => {
    const { code, notes } = migrateFrom0x(`import { la } from 'lovely-alert'
const results = await la.chain([{ title: 'One' }, { title: 'Two', text: 'Second' }])
la.theme.set('dark')
la.theme.define('ocean', { primary: '#0ea5e9', bg: '#0b1120', glow: '1' })
la.locale.set('vi')
la.confetti({ count: 80 })`)
    expect(code).toContain("import { configure, defineTheme, dialog } from 'lovely-alert'")
    expect(code).toContain("import { confetti } from 'lovely-alert/effects'")
    expect(code).toContain("import vi from 'lovely-alert/locales/vi'")
    expect(code).toContain(
      "for (const options of [{ title: 'One' }, { title: 'Two', description: 'Second' }])",
    )
    expect(code).toContain("configure({ theme: 'dark' })")
    expect(code).toContain(
      "defineTheme({ accent: '#0ea5e9', surface: '#0b1120' }, { name: 'ocean' })",
    )
    expect(code).toContain('configure({ locale: vi })')
    expect(code).toContain('confetti({ count: 80 })')
    expect(notes.join('\n')).toMatch(/glow/)
    parses(code)
  })

  it('explains what it cannot convert', () => {
    const { code, notes } = migrateFrom0x(`import { la } from 'lovely-alert'
const brand = la.mixin({ theme: 'dark' })
la.update({ text: 'Almost done' })
la.close()
la.isVisible()
la.open(options)`)
    expect(code).toContain("const brand = { theme: 'dark' }")
    expect(code).toContain("handle.update({ description: 'Almost done' })")
    expect(code).toContain('handle.dismiss()')
    expect(code).toContain('la.isVisible()')
    expect(code).toContain('dialog({ ...options }).result')
    const all = notes.join('\n')
    expect(all).toMatch(/mixin/)
    expect(all).toMatch(/isVisible/)
    expect(all).toMatch(/passed by reference/)
    expect(all).toMatch(/references remain/)
  })

  it('leaves strings and comments that mention la. alone and reports when nothing matched', () => {
    const source = "// la.success('x') in a comment\nconst text = 'la.error(1)'\n"
    const { code, changes, notes } = migrateFrom0x(source)
    expect(changes).toEqual([])
    expect(notes.join(' ')).toMatch(/No LovelyAlert 0.x calls/)
    expect(code).toContain("const text = 'la.error(1)'")
  })
})
