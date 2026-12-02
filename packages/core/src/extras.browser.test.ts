import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { chime, confetti } from './effects/index'
import './elements/index'
import type { LovelyDialogElement } from './elements/index'
import { configure, defineTheme, dialog, toast } from './index'

const top = (): HTMLDialogElement => {
  const element = [...document.querySelectorAll<HTMLDialogElement>('dialog.la-dialog')].at(-1)
  if (!element) throw new Error('no dialog is open')
  return element
}
const token = (element: Element, name: string): string =>
  getComputedStyle(element).getPropertyValue(name).trim()

afterEach(async () => {
  configure({ skin: 'solid' })
  toast.dismiss()
  for (const element of document.querySelectorAll('dialog, lovely-dialog, [data-test]')) {
    element.remove()
  }
  document.documentElement.removeAttribute('data-la-scroll-lock')
})

describe('stylesheets', () => {
  it('every sheet the library adds names all layers first, so their order never depends on timing', async () => {
    defineTheme({ radius: '20px' })
    const handle = dialog({ title: 'Layers' })
    toast('Layers')
    const ours = document.adoptedStyleSheets.filter((sheet) =>
      [...sheet.cssRules].some((rule) => rule.cssText.includes('lovely-alert.')),
    )
    expect(ours.length).toBeGreaterThanOrEqual(4)
    for (const sheet of ours) {
      const first = sheet.cssRules[0]
      expect(first).toBeInstanceOf(CSSLayerStatementRule)
      expect((first as CSSLayerStatementRule).nameList).toEqual([
        'lovely-alert.tokens',
        'lovely-alert.base',
        'lovely-alert.parts',
        'lovely-alert.skins',
      ])
    }
    handle.dismiss()
    await handle.result
    defineTheme({})
  })
})

describe('themes', () => {
  it('defineTheme() overrides tokens, and calling it again replaces the theme', async () => {
    defineTheme({ radius: '3px' })
    const handle = dialog({ title: 'Themed' })
    const surface = top().querySelector('.la-surface') as HTMLElement
    expect(getComputedStyle(surface).borderTopLeftRadius).toBe('3px')

    defineTheme({ radius: '9px' })
    expect(getComputedStyle(surface).borderTopLeftRadius).toBe('9px')
    handle.dismiss()
    await handle.result
    defineTheme({})
  })

  it('a named theme applies only with its skin', async () => {
    defineTheme({ accent: 'rgb(1, 2, 3)' }, { name: 'brand' })
    const plain = dialog({ title: 'Plain' })
    expect(token(top(), '--la-accent')).not.toBe('rgb(1, 2, 3)')
    plain.dismiss()
    await plain.result

    const branded = dialog({ title: 'Brand', skin: 'brand' })
    expect(token(top(), '--la-accent')).toBe('rgb(1, 2, 3)')
    branded.dismiss()
    await branded.result
  })

  it('built-in skins change the surface, not the markup', async () => {
    configure({ skin: 'glass' })
    toast('Glassy')
    const handle = dialog({ title: 'Glass', tone: 'success' })
    const surface = top().querySelector('.la-surface') as HTMLElement
    const filter = (element: Element): string => {
      const style = getComputedStyle(element)
      return style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter')
    }
    expect(filter(surface)).toContain('blur')
    expect(filter(document.querySelector('.la-toast') as Element)).toContain('blur')
    handle.dismiss()
    await handle.result

    const minimal = dialog({ title: 'Minimal', tone: 'success', skin: 'minimal' })
    const icon = top().querySelector('.la-icon') as HTMLElement
    expect(getComputedStyle(icon).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    minimal.dismiss()
    await minimal.result
  })
})

describe('effects', () => {
  it('confetti draws in the top layer, above an open modal, then cleans up', async () => {
    const handle = dialog({ title: 'Party' })
    const done = confetti({ count: 20, duration: 200 })
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.la-confetti')
    expect(canvas?.matches(':popover-open')).toBe(true)
    // Opened after the dialog, so it sits above it in the top layer.
    expect(getComputedStyle(canvas as HTMLCanvasElement).pointerEvents).toBe('none')
    await done
    expect(document.querySelector('canvas.la-confetti')).toBeNull()
    handle.dismiss()
    await handle.result
  })

  it('chime() never hangs when audio cannot start (no gesture, no device)', async () => {
    const Real = window.AudioContext
    let closed = false
    // Like a headless runner without a sound card: resume() never settles.
    class Stuck {
      state = 'suspended'
      resume = () => new Promise<void>(() => {})
      close = async () => {
        closed = true
      }
    }
    window.AudioContext = Stuck as unknown as typeof AudioContext
    try {
      const started = performance.now()
      await expect(chime('success')).resolves.toBeUndefined()
      expect(performance.now() - started).toBeLessThan(2000)
      expect(closed).toBe(true)
    } finally {
      window.AudioContext = Real
    }
  })

  it('chime() plays without throwing once there has been a gesture', async () => {
    await userEvent.click(document.body)
    await expect(chime('success', 0.001)).resolves.toBeUndefined()
  })
})

describe('<lovely-dialog>', () => {
  const mount = (html: string): void => {
    const host = document.createElement('div')
    host.dataset.test = ''
    host.innerHTML = html
    document.body.append(host)
  }

  it('opens from a commandfor button, borrows its children, and gives them back', async () => {
    mount(`
      <button commandfor="ask" command="--open">Ask</button>
      <lovely-dialog id="ask" heading="Delete project?" tone="danger" confirm="Delete" cancel="Keep">
        <p class="kept">This cannot be undone.</p>
      </lovely-dialog>`)
    const element = document.getElementById('ask') as LovelyDialogElement
    expect(element).toBeInstanceOf(customElements.get('lovely-dialog') as CustomElementConstructor)
    expect(element.hidden).toBe(true)

    const closed = new Promise<CustomEvent>((resolve) =>
      element.addEventListener('close', (event) => resolve(event as CustomEvent), { once: true }),
    )
    await userEvent.click(document.querySelector('[commandfor="ask"]') as HTMLElement)
    await expect.poll(() => document.querySelector('dialog.la-dialog')).not.toBeNull()
    expect(top().querySelector('.la-title')?.textContent).toBe('Delete project?')
    expect(top().querySelector('.la-body .kept')).not.toBeNull()
    expect(top().getAttribute('role')).toBe('alertdialog')
    expect(element.open).toBe(true)

    await userEvent.click(top().querySelector('[data-la-action="cancel"]') as HTMLElement)
    const event = await closed
    expect(event.detail).toEqual({ status: 'dismissed', reason: 'cancel' })
    expect(element.querySelector('.kept')).not.toBeNull()
    expect(element.open).toBe(false)
  })

  it('returns named fields as the value and uses native validation', async () => {
    mount(`
      <lovely-dialog id="name" heading="Your name" confirm="Save">
        <input name="first" required>
      </lovely-dialog>`)
    const element = document.getElementById('name') as LovelyDialogElement
    const pending = element.show()
    const input = top().querySelector('input[name="first"]') as HTMLInputElement
    await userEvent.click(top().querySelector('[data-la-action="confirm"]') as HTMLElement)
    expect(top().open).toBe(true)
    await userEvent.fill(input, 'Ada')
    await userEvent.click(top().querySelector('[data-la-action="confirm"]') as HTMLElement)
    expect(await pending).toEqual({ status: 'confirmed', value: { first: 'Ada' } })
  })
})
