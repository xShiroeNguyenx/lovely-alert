// Runs every example for real and closes whatever it opens, the way a person would: press the
// confirm button first (so onConfirm, validation and nested dialogs run), then cancel/close, then
// Escape. Each example must open something and settle.
import { configure, toast } from 'lovely-alert'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { examples } from './examples/index.js'

const live = (): HTMLDialogElement[] =>
  [...document.querySelectorAll<HTMLDialogElement>('dialog.la-dialog')].filter(
    (element) => element.open && element.dataset.laState !== 'closing',
  )

const button = (dialog: HTMLElement, name: string): HTMLButtonElement | null =>
  dialog.querySelector<HTMLButtonElement>(`[data-la-action="${name}"]:not([disabled])`)

/** Extra checks on the first dialog an example opens. */
const firstDialogChecks: Record<string, (dialog: HTMLDialogElement) => void> = {
  'dialog-sheet': (dialog) => expect(dialog.dataset.laPresentation).toBe('sheet'),
  'theme-skins': (dialog) => expect(dialog.dataset.laSkin).toBe('glass'),
  'locale-vi': (dialog) => expect(button(dialog, 'cancel')?.textContent).toBe('Huỷ'),
  'confirm-destructive': (dialog) => expect(dialog.getAttribute('role')).toBe('alertdialog'),
  'configure-global': (dialog) => expect(dialog.dataset.laTheme).toBe('dark'),
  'form-fields': (dialog) =>
    expect(dialog.querySelectorAll('input, select, textarea').length).toBeGreaterThan(10),
}

async function drive(id: string, running: Promise<unknown>): Promise<boolean> {
  let settled = false
  let failure: unknown
  running.then(
    () => {
      settled = true
    },
    (error: unknown) => {
      settled = true
      failure = error
    },
  )
  const attempts = new WeakMap<HTMLDialogElement, number>()
  let seen = false
  let checked = false
  const started = performance.now()
  while (!settled) {
    if (performance.now() - started > 25_000) throw new Error(`${id} did not settle`)
    await new Promise((resolve) => setTimeout(resolve, 150))
    if (document.querySelector('.la-toast')) seen = true
    const top = live().at(-1)
    if (!top || top.hasAttribute('data-la-busy')) continue
    seen = true
    if (!checked) {
      checked = true
      firstDialogChecks[id]?.(top)
    }
    const attempt = attempts.get(top) ?? 0
    attempts.set(top, attempt + 1)
    const confirm = button(top, 'confirm')
    const way = button(top, 'cancel') ?? button(top, 'close')
    if (attempt === 0 && confirm) confirm.click()
    else if (way) way.click()
    else if (confirm) confirm.click()
    else await userEvent.keyboard('{Escape}')
  }
  if (failure) throw failure
  return seen || document.querySelector('.la-toast') !== null
}

afterEach(() => {
  toast.dismiss()
  for (const element of document.querySelectorAll('dialog.la-dialog')) element.remove()
  document.documentElement.removeAttribute('data-la-scroll-lock')
  // Some examples change the global defaults on purpose; put them back.
  configure({
    theme: 'auto',
    skin: 'solid',
    scrollLock: true,
    locale: { ok: 'OK' },
    toast: { position: 'bottom-end', max: 3, duration: 4000 },
  })
})

describe('every catalog example runs', () => {
  it.each(examples.map((example) => [example.id, example] as const))('%s', async (id, example) => {
    const opened = await drive(id, example.run())
    expect(opened, `${id} opened nothing`).toBe(true)
    expect(live(), `${id} left a dialog open`).toHaveLength(0)
  })
})
