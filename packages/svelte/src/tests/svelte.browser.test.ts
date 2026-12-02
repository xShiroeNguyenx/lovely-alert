import type { Component, Snippet } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { cleanup, render } from 'vitest-browser-svelte'
import {
  type bindContent,
  component,
  configure,
  Dialog,
  type DialogResult,
  dialog,
  snippet,
  Toaster,
  toast,
} from '../lib/index.js'
import ContextDialog from './fixtures/ContextDialog.svelte'
import ControlledDialog from './fixtures/ControlledDialog.svelte'
import Helpers from './fixtures/Helpers.svelte'
import Tracked from './fixtures/Tracked.svelte'
import TrackedDialog from './fixtures/TrackedDialog.svelte'

const dialogs = (): HTMLDialogElement[] => [
  ...document.querySelectorAll<HTMLDialogElement>('dialog.la-dialog'),
]
const top = (): HTMLDialogElement => {
  const element = dialogs().at(-1)
  if (!element) throw new Error('no dialog is open')
  return element
}
const action = (name: string): HTMLButtonElement => {
  const button = top().querySelector<HTMLButtonElement>(`[data-la-action="${name}"]`)
  if (!button) throw new Error(`no "${name}" button`)
  return button
}
const settle = async (element: Element): Promise<void> => {
  await Promise.allSettled(
    element.getAnimations({ subtree: true }).map((animation) => animation.finished),
  )
}
const toasts = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('.la-toast')].filter(
    (element) => !element.hasAttribute('data-la-leaving'),
  )

const parking = Object.assign(document.createElement('div'), { id: 'parking' })
parking.style.cssText = 'position:fixed;left:40%;top:40%;width:8px;height:8px'
document.body.append(parking)

afterEach(async () => {
  cleanup()
  await expect.poll(() => dialogs().length).toBe(0)
  // A pointer left resting on the toasts would pause them.
  await userEvent.hover(parking)
  toast.dismiss()
  await expect.poll(() => document.querySelectorAll('.la-toast').length).toBe(0)
})

describe('<Dialog>', () => {
  it('opens, closes on Escape, and reports it through bind:open and onresult', async () => {
    const results: DialogResult[] = []
    const screen = await render(ControlledDialog, {
      props: { onresult: (result: DialogResult) => results.push(result) },
    })
    await screen.getByRole('button', { name: 'Open' }).click()
    await expect.poll(() => dialogs().length).toBe(1)
    expect(top().matches(':modal')).toBe(true)
    expect(top().querySelector('.la-title')?.textContent).toBe('Delete file?')
    expect(top().querySelector('.la-description')?.textContent).toBe('This cannot be undone.')
    await expect
      .poll(() => top().querySelector('.la-body [data-testid="body"]')?.textContent)
      .toBe('Body')

    await settle(top())
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => dialogs().length).toBe(0)
    expect(results).toEqual([{ status: 'dismissed', reason: 'escape' }])
    await expect.element(screen.getByTestId('state')).toHaveTextContent('false')
  })

  it('resolves confirmed when the confirm action is taken', async () => {
    const onresult = vi.fn()
    await render(Dialog, { props: { open: true, title: 'Save?', confirm: 'Save', onresult } })
    await expect.poll(() => dialogs().length).toBe(1)
    await settle(top())
    await userEvent.click(action('confirm'))
    await expect.poll(() => onresult.mock.calls.length).toBe(1)
    expect(onresult).toHaveBeenCalledWith({ status: 'confirmed', value: undefined })
  })

  it('renders its children with the contexts around <Dialog>', async () => {
    await render(ContextDialog)
    await expect.poll(() => top().querySelector('[data-testid="theme"]')?.textContent).toBe('dark')
  })

  it('unmounts its children once closed by the parent', async () => {
    const log: string[] = []
    const screen = await render(TrackedDialog, { props: { open: true, log } })
    await expect.poll(() => top().querySelector('[data-testid="tracked"]')).not.toBeNull()
    await screen.rerender({ open: false })
    await expect.poll(() => dialogs().length).toBe(0)
    await expect.poll(() => log).toEqual(['mount', 'unmount'])
  })

  it('keeps children state when other options change', async () => {
    const log: string[] = []
    const screen = await render(TrackedDialog, { props: { open: true, log, title: 'First' } })
    await expect.poll(() => dialogs().length).toBe(1)
    await settle(top())
    await screen.getByTestId('counter').click()
    await expect.element(screen.getByTestId('counter')).toHaveTextContent('1')
    await screen.rerender({ title: 'Second' })
    await expect.poll(() => top().querySelector('.la-title')?.textContent).toBe('Second')
    expect(dialogs()).toHaveLength(1)
    await expect.element(screen.getByTestId('counter')).toHaveTextContent('1')
    expect(log).toEqual(['mount'])
  })

  it('unmounting one <Dialog> leaves overlays opened elsewhere alone', async () => {
    const other = dialog({ title: 'Opened elsewhere' })
    const screen = await render(Dialog, { props: { open: true, title: 'Mine' } })
    await expect.poll(() => dialogs().length).toBe(2)
    screen.unmount()
    await expect.poll(() => dialogs().length).toBe(1)
    expect(top().querySelector('.la-title')?.textContent).toBe('Opened elsewhere')
    other.dismiss()
    await other.result
  })
})

interface Exposed {
  bound: ReturnType<typeof bindContent>
  ShowTheme: Component
  saved: Snippet<[unknown]>
}

async function exposed(): Promise<Exposed> {
  let value: Exposed | undefined
  await render(Helpers, { props: { onready: (helpers: unknown) => (value = helpers as Exposed) } })
  if (!value) throw new Error('not ready')
  return value
}

describe('content helpers', () => {
  it('component() mounts into a dialog slot and unmounts when it closes', async () => {
    const log: string[] = []
    const handle = dialog({ title: 'Component', body: component(Tracked, { log }) })
    await expect.poll(() => top().querySelector('.la-body [data-testid="tracked"]')).not.toBeNull()
    handle.dismiss()
    await handle.result
    expect(log).toEqual(['mount', 'unmount'])
  })

  it('snippet() renders a snippet with its argument in a toast, and updates in place', async () => {
    const { saved } = await exposed()
    const handle = toast.success(snippet(saved, 'report'), { duration: Infinity })
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title b')?.textContent)
      .toBe('Saved report')
    handle.update({ title: snippet(saved, 'draft') })
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title b')?.textContent)
      .toBe('Saved draft')
  })

  it('bindContent() gives content the contexts of the component that called it', async () => {
    const { bound, ShowTheme } = await exposed()
    const handle = dialog({ title: bound.component(ShowTheme) })
    await expect
      .poll(() => top().querySelector('.la-title [data-testid="theme"]')?.textContent)
      .toBe('from-parent')
    handle.dismiss()
    await handle.result
  })
})

describe('<Toaster>', () => {
  it('configures where toasts of the default instance go', async () => {
    await render(Toaster, { props: { position: 'top-center' } })
    toast('Hello')
    await expect
      .poll(() => toasts()[0]?.closest<HTMLElement>('[data-la-position]')?.dataset.laPosition)
      .toBe('top-center')
    configure({ toast: { position: 'bottom-end' } })
  })
})
