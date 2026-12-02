import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { createLovely, dialog, toast } from '../index'

const toasts = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.la-toast')]
const titles = (): string[] =>
  toasts()
    .filter((element) => !element.hasAttribute('data-la-leaving'))
    .map((element) => element.querySelector('.la-toast-title')?.textContent ?? '')
const byTitle = (title: string): HTMLElement => {
  const found = toasts().find(
    (element) => element.querySelector('.la-toast-title')?.textContent === title,
  )
  if (!found) throw new Error(`no toast titled "${title}"`)
  return found
}
const toaster = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('.la-toaster')
  if (!element) throw new Error('no toaster')
  return element
}
/** Wait for a toast's entrance to finish, as a person would before clicking it. */
const settle = async (element: HTMLElement): Promise<void> => {
  await Promise.allSettled(
    element.getAnimations({ subtree: true }).map((animation) => animation.finished),
  )
}
const gone = async (): Promise<void> => {
  await expect.poll(() => toasts().length).toBe(0)
}

/** Drag a toast sideways with real pointer events. */
const drag = (element: HTMLElement, distance: number): void => {
  const fire = (type: string, x: number, time: number): void => {
    const event = new PointerEvent(type, {
      bubbles: true,
      button: 0,
      clientX: x,
      clientY: 10,
      pointerId: 1,
    })
    Object.defineProperty(event, 'timeStamp', { value: time })
    element.dispatchEvent(event)
  }
  fire('pointerdown', 100, 0)
  fire('pointermove', 100 + distance / 2, 400)
  fire('pointermove', 100 + distance, 800)
  fire('pointerup', 100 + distance, 800)
}

/** A spot well away from every toast position, to rest the pointer on. */
const parking = Object.assign(document.createElement('div'), { id: 'parking' })
parking.style.cssText = 'position:fixed;left:40%;top:40%;width:8px;height:8px'
document.body.append(parking)
const park = (): Promise<void> => userEvent.hover(parking)

afterEach(async () => {
  // A test may leave the pointer resting on the toasts, which (rightly) pauses them.
  await park()
  toast.dismiss()
  await gone()
  for (const element of document.querySelectorAll('dialog')) element.remove()
  document.documentElement.removeAttribute('data-la-scroll-lock')
})

describe('rendering', () => {
  it('shows a status toast in the top layer, inside a labelled region', () => {
    toast('Saved')
    const region = toaster()
    expect(region.matches(':popover-open')).toBe(true)
    expect(region.getAttribute('aria-label')).toBe('Notifications')
    const element = byTitle('Saved')
    expect(element.getAttribute('role')).toBe('status')
    expect(element.dataset.laShape).toBe('pill')
    expect(getComputedStyle(element).position).toBe('absolute')
  })

  it('is a pill on its own and a card with a description or an action', () => {
    toast('Pill')
    toast.success('Card', { description: 'With more to say' })
    toast('Action', { action: { label: 'Undo', onClick: () => {} } })
    expect(byTitle('Pill').dataset.laShape).toBe('pill')
    expect(byTitle('Card').dataset.laShape).toBe('card')
    expect(byTitle('Card').querySelector('.la-toast-icon svg')).not.toBeNull()
    expect(byTitle('Action').dataset.laShape).toBe('card')
  })

  it('announces errors assertively and never parses strings as markup', () => {
    toast.error('<img src=x onerror="window.__pwned = true">')
    const element = toasts()[0]
    expect(element?.getAttribute('role')).toBe('alert')
    expect(element?.querySelector('img')).toBeNull()
    expect((window as { __pwned?: boolean }).__pwned).toBeUndefined()
  })
})

describe('lifetime', () => {
  it('leaves by itself after its duration, with a real exit animation', async () => {
    const onDismiss = vi.fn()
    toast('Brief', { duration: 60, onDismiss })
    const element = byTitle('Brief')
    // Look at the exact moment it starts leaving (polling could miss a short exit entirely).
    const leaving = await new Promise<{ connected: boolean; animations: number }>((resolve) => {
      new MutationObserver((_, observer) => {
        if (!element.hasAttribute('data-la-leaving')) return
        observer.disconnect()
        resolve({ connected: element.isConnected, animations: element.getAnimations().length })
      }).observe(element, { attributes: true, attributeFilter: ['data-la-leaving'] })
    })
    // Still in the document while the exit plays.
    expect(leaving.connected).toBe(true)
    expect(leaving.animations).toBeGreaterThan(0)
    await gone()
    expect(onDismiss).toHaveBeenCalledWith('timer')
  })

  it('does not time out while the stack is hovered', async () => {
    toast('Reading', { duration: 1200 })
    // Hovering waits for the entrance to settle, so the duration must outlast that.
    await userEvent.hover(byTitle('Reading'))
    expect(toaster().hasAttribute('data-la-expanded')).toBe(true)
    // Longer than the whole duration: it would be gone by now without the pause.
    await new Promise((resolve) => setTimeout(resolve, 1500))
    expect(titles()).toEqual(['Reading'])
    await park()
    expect(toaster().hasAttribute('data-la-expanded')).toBe(false)
    await gone()
  })

  it('loading toasts stay until told otherwise', async () => {
    const handle = toast.loading('Working', { duration: undefined })
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(titles()).toEqual(['Working'])
    handle.dismiss()
    await gone()
  })
})

describe('updating', () => {
  it('update() changes the same element in place', () => {
    const handle = toast.loading('Uploading')
    const element = byTitle('Uploading')
    expect(element.querySelector('.la-toast-spinner')).not.toBeNull()
    handle.update({ title: 'Uploaded', tone: 'success', description: '3 files' })
    expect(byTitle('Uploaded')).toBe(element)
    expect(element.dataset.laShape).toBe('card')
    expect(element.querySelector('.la-toast-spinner')).toBeNull()
    expect(toasts()).toHaveLength(1)
  })

  it('reusing an id replaces the toast instead of adding one', () => {
    toast('First', { id: 'sync' })
    toast('Second', { id: 'sync' })
    expect(titles()).toEqual(['Second'])
  })

  it('promise() goes from loading to success and hands the promise back', async () => {
    let resolve!: (value: number) => void
    const work = new Promise<number>((done) => {
      resolve = done
    })
    const returned = toast.promise(work, {
      loading: 'Saving',
      success: (count) => `Saved ${count} files`,
      error: 'Failed',
    })
    expect(returned).toBe(work)
    expect(byTitle('Saving').dataset.laTone).toBe('loading')
    resolve(3)
    await expect.poll(titles).toEqual(['Saved 3 files'])
    expect(byTitle('Saved 3 files').dataset.laTone).toBe('success')
  })

  it('promise() shows the error and still rejects for the caller', async () => {
    const work = Promise.reject(new Error('offline'))
    const returned = toast.promise(work, {
      loading: 'Saving',
      success: 'Saved',
      error: (reason) => ({ title: 'Could not save', description: (reason as Error).message }),
    })
    await expect(returned).rejects.toThrow('offline')
    await expect.poll(titles).toEqual(['Could not save'])
    const element = byTitle('Could not save')
    expect(element.dataset.laTone).toBe('danger')
    expect(element.querySelector('.la-toast-description')?.textContent).toBe('offline')
  })
})

describe('stack', () => {
  it('shows at most `max` toasts and queues the rest', async () => {
    const lovely = createLovely({ toast: { max: 2, duration: Number.POSITIVE_INFINITY } })
    const one = lovely.toast('One')
    lovely.toast('Two')
    lovely.toast('Three')
    expect(titles()).toEqual(['One', 'Two'])
    one.dismiss()
    await expect.poll(titles).toEqual(['Two', 'Three'])
    lovely.toast.dismiss()
    await gone()
  })

  it('collapses behind the front toast and spreads out when expanded', async () => {
    toast('Old', { duration: Number.POSITIVE_INFINITY })
    toast('New', { duration: Number.POSITIVE_INFINITY })
    const [older, newer] = [byTitle('Old'), byTitle('New')]
    expect(newer.hasAttribute('data-la-front')).toBe(true)
    expect(older.hasAttribute('data-la-front')).toBe(false)
    expect(Number(older.style.getPropertyValue('--la-s'))).toBeLessThan(1)
    const collapsed = Math.abs(Number.parseFloat(older.style.getPropertyValue('--la-y')))

    await userEvent.hover(newer)
    expect(older.style.getPropertyValue('--la-s')).toBe('1')
    const expanded = Math.abs(Number.parseFloat(older.style.getPropertyValue('--la-y')))
    // Spread out by at least the front toast's own height.
    expect(expanded).toBeGreaterThanOrEqual(newer.offsetHeight)
    expect(expanded).toBeGreaterThan(collapsed)
    await park()
  })

  it('a stack that empties under a resting pointer does not pause the next toasts', async () => {
    toast('Under the pointer', { duration: Number.POSITIVE_INFINITY, closeButton: true })
    const close = byTitle('Under the pointer').querySelector('.la-toast-close') as HTMLElement
    await userEvent.click(close)
    await gone()
    // The pointer has not moved. A toast showing up elsewhere must still time out.
    toast('Next', { duration: 80, position: 'top-start' })
    await gone()
  })

  it('dismiss() without an id clears everything, queued toasts included', async () => {
    for (const name of ['a', 'b', 'c', 'd', 'e']) {
      toast(name, { duration: Number.POSITIVE_INFINITY })
    }
    expect(toasts()).toHaveLength(3)
    toast.dismiss()
    await gone()
  })
})

describe('interaction', () => {
  it('runs the action and closes; returning false keeps the toast', async () => {
    const undo = vi.fn()
    const onDismiss = vi.fn()
    toast('Deleted', { duration: Infinity, action: { label: 'Undo', onClick: undo }, onDismiss })
    await settle(byTitle('Deleted'))
    await userEvent.click(byTitle('Deleted').querySelector('.la-toast-action') as HTMLElement)
    expect(undo).toHaveBeenCalledTimes(1)
    await gone()
    expect(onDismiss).toHaveBeenCalledWith('action')

    toast('Sticky', { duration: Infinity, action: { label: 'Retry', onClick: () => false } })
    await settle(byTitle('Sticky'))
    await userEvent.click(byTitle('Sticky').querySelector('.la-toast-action') as HTMLElement)
    expect(titles()).toEqual(['Sticky'])
  })

  it('has an optional close button', async () => {
    const onDismiss = vi.fn()
    toast('Closable', { duration: Infinity, closeButton: true, onDismiss })
    await settle(byTitle('Closable'))
    const close = byTitle('Closable').querySelector<HTMLElement>('.la-toast-close')
    expect(close?.getAttribute('aria-label')).toBe('Close')
    await userEvent.click(close as HTMLElement)
    await gone()
    expect(onDismiss).toHaveBeenCalledWith('close')
  })

  it('swipes away past the threshold and springs back from a short drag', async () => {
    const onDismiss = vi.fn()
    toast('Swipe me', { duration: Number.POSITIVE_INFINITY, onDismiss })
    const element = byTitle('Swipe me')

    drag(element, 30)
    expect(element.hasAttribute('data-la-leaving')).toBe(false)
    expect(element.style.getPropertyValue('--la-swipe')).toBe('')

    drag(element, 140)
    expect(element.hasAttribute('data-la-leaving')).toBe(true)
    await gone()
    expect(onDismiss).toHaveBeenCalledWith('swipe')
  })

  it('dismissible: false cannot be swiped away', () => {
    toast('Pinned', { duration: Number.POSITIVE_INFINITY, dismissible: false })
    const element = byTitle('Pinned')
    drag(element, 200)
    expect(element.hasAttribute('data-la-leaving')).toBe(false)
  })

  it('Escape dismisses the focused toast', async () => {
    toast('Focusable', { duration: Number.POSITIVE_INFINITY })
    byTitle('Focusable').focus()
    await userEvent.keyboard('{Escape}')
    await gone()
  })
})

describe('with a modal dialog', () => {
  it('stays clickable above a modal by moving into it, and moves back out afterwards', async () => {
    const undo = vi.fn()
    toast('Before the dialog', {
      duration: Number.POSITIVE_INFINITY,
      action: { label: 'Undo', onClick: undo },
    })
    expect(toaster().parentElement).toBe(document.body)

    const handle = dialog({ title: 'Modal' })
    const modal = handle.element as HTMLDialogElement
    expect(toaster().parentElement).toBe(modal)
    expect(toaster().matches(':popover-open')).toBe(true)

    // A real click: it would not reach the button if the toast were inert or covered.
    await userEvent.click(
      byTitle('Before the dialog').querySelector('.la-toast-action') as HTMLElement,
    )
    expect(undo).toHaveBeenCalledTimes(1)
    await gone()

    toast('While the dialog is open', { duration: Number.POSITIVE_INFINITY })
    expect(toaster().parentElement).toBe(modal)

    handle.dismiss()
    await handle.result
    expect(toaster().parentElement).toBe(document.body)
    expect(toaster().matches(':popover-open')).toBe(true)
    expect(titles()).toEqual(['While the dialog is open'])
  })

  it('Escape on a toast inside a dialog closes the toast, not the dialog', async () => {
    const handle = dialog({ title: 'Modal' })
    toast('Inside', { duration: Number.POSITIVE_INFINITY })
    byTitle('Inside').focus()
    await userEvent.keyboard('{Escape}')
    await gone()
    expect((handle.element as HTMLDialogElement).open).toBe(true)
    expect((handle.element as HTMLDialogElement).dataset.laState).toBeUndefined()
    handle.dismiss()
    await handle.result
  })
})
