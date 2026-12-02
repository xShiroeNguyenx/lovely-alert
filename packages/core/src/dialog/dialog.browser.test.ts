import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { alert, confirm, dialog, html, trusted } from '../index'

const open = (): HTMLDialogElement[] => [
  ...document.querySelectorAll<HTMLDialogElement>('dialog.la-dialog'),
]
const top = (): HTMLDialogElement => {
  const element = open().at(-1)
  if (!element) throw new Error('no dialog is open')
  return element
}
const action = (name: string, within: HTMLElement = top()): HTMLButtonElement => {
  const button = within.querySelector<HTMLButtonElement>(`[data-la-action="${name}"]`)
  if (!button) throw new Error(`no "${name}" button`)
  return button
}
const trigger = (): HTMLButtonElement => {
  const button = document.createElement('button')
  button.textContent = 'Open'
  button.dataset.testTrigger = ''
  document.body.append(button)
  button.focus()
  return button
}

/** The first `transform` keyframe of the top dialog's entrance animation. */
const entranceTransform = (): string => {
  const frames = top()
    .querySelector('.la-surface')
    ?.getAnimations()
    .flatMap((animation) => (animation.effect as KeyframeEffect).getKeyframes())
  return String(frames?.find((frame) => typeof frame.transform === 'string')?.transform)
}

afterEach(() => {
  for (const element of open()) element.remove()
  for (const element of document.querySelectorAll('[data-test-trigger]')) element.remove()
  document.documentElement.removeAttribute('data-la-scroll-lock')
})

describe('native dialog', () => {
  it('opens as a labelled modal in the top layer and cleans up after itself', async () => {
    const done = alert('Saved', 'Your profile is up to date.')
    const element = top()
    expect(element.matches(':modal')).toBe(true)
    const title = document.getElementById(element.getAttribute('aria-labelledby') ?? '')
    const description = document.getElementById(element.getAttribute('aria-describedby') ?? '')
    expect(title?.textContent).toBe('Saved')
    expect(description?.textContent).toBe('Your profile is up to date.')

    await userEvent.click(action('confirm'))
    await done
    expect(open()).toHaveLength(0)
  })

  it('hands focus back to the element that opened it', async () => {
    const button = trigger()
    const done = alert('Hello')
    expect(top().contains(document.activeElement)).toBe(true)
    await userEvent.click(action('confirm'))
    await done
    expect(document.activeElement).toBe(button)
  })

  it('returns focus to the trigger even when the click did not focus it (Safari)', async () => {
    const button = trigger()
    button.blur()
    expect(document.activeElement).toBe(document.body)
    const handle = dialog({ title: 'From a button', from: button })
    handle.dismiss()
    await handle.result
    expect(document.activeElement).toBe(button)
  })

  it('locks page scroll only while a dialog is open', async () => {
    const root = document.documentElement
    const handle = dialog({ title: 'Lock' })
    expect(root.hasAttribute('data-la-scroll-lock')).toBe(true)
    handle.dismiss()
    await handle.result
    expect(root.hasAttribute('data-la-scroll-lock')).toBe(false)
  })
})

describe('confirm()', () => {
  it('resolves true on confirm and false on cancel', async () => {
    const yes = confirm('Publish?')
    await userEvent.click(action('confirm'))
    expect(await yes).toBe(true)

    const no = confirm('Publish?')
    await userEvent.click(action('cancel'))
    expect(await no).toBe(false)
  })

  it('treats Escape as "no" but ignores backdrop clicks', async () => {
    const answer = confirm('Delete?')
    const element = top()
    expect(element.getAttribute('role')).toBe('alertdialog')
    await userEvent.click(element, { position: { x: 4, y: 4 } })
    expect(element.isConnected).toBe(true)
    expect(element.dataset.laState).toBeUndefined()
    await userEvent.keyboard('{Escape}')
    expect(await answer).toBe(false)
  })

  it('focuses the safe choice for destructive prompts', async () => {
    const answer = confirm({ title: 'Delete?', tone: 'danger', confirm: 'Delete' })
    expect(document.activeElement).toBe(action('cancel'))
    expect(action('confirm').dataset.laVariant).toBe('danger')
    await userEvent.click(action('cancel'))
    await answer
  })

  it('submits on Enter from the confirm button', async () => {
    const answer = confirm('Continue?')
    expect(document.activeElement).toBe(action('confirm'))
    await userEvent.keyboard('{Enter}')
    expect(await answer).toBe(true)
  })
})

describe('dismissal', () => {
  it('reports why a dialog was dismissed', async () => {
    const outside = dialog({ title: 'Outside' })
    await userEvent.click(top(), { position: { x: 4, y: 4 } })
    expect(await outside.result).toEqual({ status: 'dismissed', reason: 'outside' })

    const viaEscape = dialog({ title: 'Escape' })
    await userEvent.keyboard('{Escape}')
    expect(await viaEscape.result).toEqual({ status: 'dismissed', reason: 'escape' })

    const close = dialog({ title: 'Close', closeButton: true })
    await userEvent.click(action('close'))
    expect(await close.result).toEqual({ status: 'dismissed', reason: 'close' })

    const deny = dialog({ title: 'Deny', deny: 'No' })
    await userEvent.click(action('deny'))
    expect(await deny.result).toEqual({ status: 'denied' })
  })

  it('dismissible: false ignores Escape and the backdrop', async () => {
    const handle = dialog({ title: 'Locked', dismissible: false })
    const element = top()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(element, { position: { x: 4, y: 4 } })
    expect(element.open).toBe(true)
    expect(element.dataset.laState).toBeUndefined()
    handle.close('done')
    expect(await handle.result).toEqual({ status: 'confirmed', value: 'done' })
  })

  it('plays the exit before removing the dialog, with no fixed timeout', async () => {
    const handle = dialog({ title: 'Leaving' })
    const element = top()
    handle.dismiss()
    // Still on screen and marked as closing while the exit animation runs.
    expect(element.isConnected).toBe(true)
    expect(element.dataset.laState).toBe('closing')
    const surface = element.querySelector('.la-surface')
    expect(surface?.getAnimations().length).toBeGreaterThan(0)
    expect(await handle.result).toEqual({ status: 'dismissed', reason: 'api' })
    expect(element.isConnected).toBe(false)
  })

  it('auto-dismisses on a timer and on an abort signal', async () => {
    const timed = dialog({ title: 'Timed', timer: 30 })
    expect(await timed.result).toEqual({ status: 'dismissed', reason: 'timer' })

    const controller = new AbortController()
    const aborted = dialog({ title: 'Abortable', signal: controller.signal })
    controller.abort()
    expect(await aborted.result).toEqual({ status: 'dismissed', reason: 'abort' })
  })
})

describe('stacking', () => {
  it('stacks dialogs and lets Escape close only the top one', async () => {
    const lower = dialog({ title: 'Lower' })
    const upper = dialog({ title: 'Upper' })
    const [first, second] = open()
    expect(first?.hasAttribute('data-la-covered')).toBe(true)
    expect(second?.dataset.laDepth).toBe('1')

    await userEvent.keyboard('{Escape}')
    expect(await upper.result).toEqual({ status: 'dismissed', reason: 'escape' })
    expect(first?.open).toBe(true)
    expect(first?.hasAttribute('data-la-covered')).toBe(false)

    lower.dismiss()
    await lower.result
  })

  it('replace dismisses whatever was open', async () => {
    const old = dialog({ title: 'Old' })
    const next = dialog({ title: 'New', stacking: 'replace' })
    expect(await old.result).toEqual({ status: 'dismissed', reason: 'replaced' })
    expect(open()).toHaveLength(1)
    next.dismiss()
    await next.result
  })

  it('queue opens dialogs strictly one after another', async () => {
    const titles = (): string[] =>
      open().map((el) => el.querySelector('.la-title')?.textContent ?? '')
    const one = dialog({ title: 'One', stacking: 'queue' })
    const two = dialog({ title: 'Two', stacking: 'queue' })
    const three = dialog({ title: 'Three', stacking: 'queue' })
    await expect.poll(titles).toEqual(['One'])
    one.close()
    await one.result
    await expect.poll(titles).toEqual(['Two'])
    two.close()
    await two.result
    await expect.poll(titles).toEqual(['Three'])
    three.close()
    await three.result
    expect(open()).toHaveLength(0)
  })
})

describe('content safety', () => {
  it('never parses plain strings as markup', async () => {
    const handle = dialog({
      title: '<img src=x onerror="window.__pwned = true">',
      description: '<b>bold</b>',
    })
    const element = top()
    expect(element.querySelector('img')).toBeNull()
    expect(element.querySelector('.la-description b')).toBeNull()
    expect(element.querySelector('.la-description')?.textContent).toBe('<b>bold</b>')
    handle.dismiss()
    await handle.result
    expect((window as { __pwned?: boolean }).__pwned).toBeUndefined()
  })

  it('html() strips active content; trusted() and nodes are inserted as given', async () => {
    const node = document.createElement('em')
    node.textContent = 'node'
    const handle = dialog({
      title: trusted('<span class="t">trusted</span>'),
      description: html('<b>safe</b><script>window.__pwned = true</script>'),
      body: node,
    })
    const element = top()
    expect(element.querySelector('.la-title .t')?.textContent).toBe('trusted')
    expect(element.querySelector('.la-description script')).toBeNull()
    expect(element.querySelector('.la-description')?.textContent).toContain('safe')
    expect(element.querySelector('.la-body em')).toBe(node)
    handle.dismiss()
    await handle.result
    expect((window as { __pwned?: boolean }).__pwned).toBeUndefined()
  })
})

describe('onConfirm', () => {
  it('shows a busy state, keeps the dialog open on false, and resolves with the value', async () => {
    let release!: (value: string | false) => void
    let calls = 0
    const handle = dialog<string>({
      title: 'Save?',
      cancel: 'Cancel',
      onConfirm: () => {
        calls++
        return new Promise<string | false>((resolve) => {
          release = resolve
        })
      },
    })
    await userEvent.click(action('confirm'))
    expect(action('confirm').getAttribute('aria-busy')).toBe('true')
    expect(action('cancel').getAttribute('aria-disabled')).toBe('true')
    // Screen readers hear that something is happening.
    expect(top().querySelector('[role="status"]')?.textContent).toBe('Working…')

    release(false)
    await expect.poll(() => action('confirm').getAttribute('aria-busy')).toBe('false')
    expect(top().open).toBe(true)

    await userEvent.click(action('confirm'))
    release('saved')
    expect(await handle.result).toEqual({ status: 'confirmed', value: 'saved' })
    expect(calls).toBe(2)
  })

  it('shows a thrown error inside the dialog and stays open', async () => {
    const handle = dialog({
      title: 'Sync?',
      onConfirm: () => {
        throw new Error('Server unreachable')
      },
    })
    await userEvent.click(action('confirm'))
    const error = top().querySelector<HTMLElement>('.la-error')
    await expect.poll(() => error?.hidden).toBe(false)
    expect(error?.textContent).toBe('Server unreachable')
    expect(error?.getAttribute('role')).toBe('alert')
    expect(top().open).toBe(true)
    handle.dismiss()
    await handle.result
  })
})

describe('render functions', () => {
  it('run their cleanup when the content is replaced and when the dialog closes', async () => {
    const log: string[] = []
    const body = (name: string) => (slot: HTMLElement) => {
      slot.textContent = name
      log.push(`mount ${name}`)
      return () => log.push(`cleanup ${name}`)
    }
    const handle = dialog({ title: 'Live', body: body('first') })
    expect(log).toEqual(['mount first'])
    handle.update({ body: body('second') })
    expect(log).toEqual(['mount first', 'mount second', 'cleanup first'])
    handle.dismiss()
    await handle.result
    expect(log).toEqual(['mount first', 'mount second', 'cleanup first', 'cleanup second'])
  })

  it('also clean up inside toasts', async () => {
    const { toast } = await import('../index')
    const log: string[] = []
    const t = toast(
      (slot) => {
        slot.textContent = 'live'
        return () => log.push('cleanup')
      },
      { duration: Number.POSITIVE_INFINITY },
    )
    t.dismiss()
    await expect.poll(() => log).toEqual(['cleanup'])
  })
})

describe('handle', () => {
  it('update() changes an open dialog in place', async () => {
    const handle = dialog({ title: 'Uploading…', confirm: false })
    const element = top()
    expect(element.querySelector('[data-la-action="confirm"]')).toBeNull()
    handle.update({ title: 'Uploaded', tone: 'success', confirm: 'Done' })
    expect(top()).toBe(element)
    expect(element.querySelector('.la-title')?.textContent).toBe('Uploaded')
    expect(element.dataset.laTone).toBe('success')
    expect(element.querySelector('.la-icon svg')).not.toBeNull()
    await userEvent.click(action('confirm'))
    await handle.result
  })
})

describe('motion', () => {
  it('grows out of the trigger: the entrance starts on top of it', async () => {
    const button = trigger()
    button.style.cssText = 'position:fixed;left:8px;top:8px;width:80px;height:32px'
    const handle = dialog({ title: 'Morph', from: button, presentation: 'dialog', width: '12rem' })
    // The trigger sits top-left of the centred surface, so the start is shifted up and left.
    const [dx, dy] =
      /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(entranceTransform())?.slice(1) ?? []
    expect(Number(dx)).toBeLessThan(0)
    expect(Number(dy)).toBeLessThan(0)
    handle.dismiss()
    await handle.result
  })

  it('presents as a bottom sheet that slides up, on demand and on narrow screens', async () => {
    const forced = dialog({ title: 'Sheet', presentation: 'sheet' })
    expect(entranceTransform()).toBe('translateY(100%)')
    const surface = top().querySelector<HTMLElement>('.la-surface')
    // Once the slide has finished, the sheet rests on the bottom edge.
    await Promise.all(surface?.getAnimations().map((animation) => animation.finished) ?? [])
    expect(surface?.getBoundingClientRect().bottom).toBeCloseTo(window.innerHeight, 0)
    forced.dismiss()
    await forced.result

    // The test viewport is phone-sized, so `auto` resolves to a sheet too.
    expect(window.innerWidth).toBeLessThan(480)
    const auto = dialog({ title: 'Auto' })
    expect(entranceTransform()).toBe('translateY(100%)')
    auto.dismiss()
    await auto.result
  })

  it('gets real styles from the injected sheet', async () => {
    const handle = dialog({ title: 'Styled', tone: 'danger' })
    const surface = top().querySelector<HTMLElement>('.la-surface')
    if (!surface) throw new Error('no surface')
    const style = getComputedStyle(surface)
    expect(style.display).toBe('grid')
    expect(style.getPropertyValue('--la-spring-snappy')).toContain('linear(')
    expect(Number.parseFloat(style.borderTopLeftRadius)).toBeGreaterThan(0)
    handle.dismiss()
    await handle.result
  })
})

describe('sheet drag', () => {
  /** Drag the grabber down with real pointer events, over `ms` milliseconds. */
  const dragDown = (distance: number, ms: number): void => {
    const grabber = top().querySelector<HTMLElement>('.la-grabber') as HTMLElement
    const fire = (type: string, y: number, time: number): void => {
      const event = new PointerEvent(type, { bubbles: true, button: 0, clientY: y, pointerId: 1 })
      Object.defineProperty(event, 'timeStamp', { value: time })
      grabber.dispatchEvent(event)
    }
    fire('pointerdown', 100, 0)
    fire('pointermove', 100 + distance / 2, ms / 2)
    fire('pointermove', 100 + distance, ms)
    fire('pointerup', 100 + distance, ms)
  }

  it('shows a grabber only when presented as a sheet', async () => {
    const centred = dialog({ title: 'Centred', presentation: 'dialog' })
    const grabber = top().querySelector<HTMLElement>('.la-grabber')
    expect(grabber && getComputedStyle(grabber).display).toBe('none')
    centred.dismiss()
    await centred.result

    const sheet = dialog({ title: 'Sheet', presentation: 'sheet' })
    const shown = top().querySelector<HTMLElement>('.la-grabber')
    expect(shown && getComputedStyle(shown).display).toBe('block')
    sheet.dismiss()
    await sheet.result
  })

  it('springs back from a short drag and closes past the threshold', async () => {
    const handle = dialog({ title: 'Sheet', presentation: 'sheet' })
    const element = top()
    const surface = element.querySelector<HTMLElement>('.la-surface') as HTMLElement
    await Promise.all(surface.getAnimations().map((animation) => animation.finished))

    dragDown(20, 400)
    expect(element.dataset.laState).toBeUndefined()
    expect(surface.style.transform).toBe('')
    expect(element.hasAttribute('data-la-dragging')).toBe(false)

    dragDown(surface.offsetHeight, 400)
    expect(await handle.result).toEqual({ status: 'dismissed', reason: 'drag' })
  })

  it('closes on a quick flick, but never when the dialog cannot be dismissed', async () => {
    const flick = dialog({ title: 'Flick', presentation: 'sheet' })
    dragDown(40, 40)
    expect(await flick.result).toEqual({ status: 'dismissed', reason: 'drag' })

    const locked = dialog({ title: 'Locked', presentation: 'sheet', dismissible: false })
    dragDown(600, 100)
    expect(top().dataset.laState).toBeUndefined()
    locked.dismiss()
    await locked.result
  })
})
