import { afterEach, describe, expect, expectTypeOf, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { form } from '../index'
import { otp, rating, tags } from './index'

const top = (): HTMLDialogElement => {
  const element = [...document.querySelectorAll<HTMLDialogElement>('dialog.la-dialog')].at(-1)
  if (!element) throw new Error('no dialog is open')
  return element
}
const action = (name: string): HTMLButtonElement =>
  top().querySelector<HTMLButtonElement>(`[data-la-action="${name}"]`) as HTMLButtonElement
const errorOf = (name: string): string | null => {
  const error = top().querySelector<HTMLElement>(`[data-la-field="${name}"] .la-field-error`)
  return error && !error.hidden ? error.textContent : null
}

afterEach(() => {
  for (const element of document.querySelectorAll('dialog')) element.remove()
  document.documentElement.removeAttribute('data-la-scroll-lock')
})

describe('otp()', () => {
  it('is one real one-time-code input that keeps only allowed characters', async () => {
    const pending = form({ title: 'Verify', fields: { code: otp({ label: 'Code', length: 4 }) } })
    expectTypeOf(pending).toEqualTypeOf<Promise<{ code: string } | null>>()
    const input = top().querySelector<HTMLInputElement>('.la-otp-input') as HTMLInputElement
    // The attribute, not the property: Firefox reports '' for tokens it does not use itself.
    expect(input.getAttribute('autocomplete')).toBe('one-time-code')
    expect(input.inputMode).toBe('numeric')
    expect(document.activeElement).toBe(input)

    await userEvent.keyboard('1a2')
    expect(input.value).toBe('12')
    const slots = [...top().querySelectorAll('.la-otp-slot')].map((slot) => slot.textContent)
    expect(slots).toEqual(['1', '2', '', ''])
    expect(top().querySelectorAll('.la-otp-slot')[2]?.hasAttribute('data-la-active')).toBe(true)

    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('code')).toBe('Enter all 4 characters.')
    input.focus()
    await userEvent.keyboard('34')
    await userEvent.click(action('confirm'))
    expect(await pending).toEqual({ code: '1234' })
  })

  it('can submit itself once complete', async () => {
    const pending = form({
      title: 'Verify',
      fields: { code: otp({ length: 3, autoSubmit: true }) },
    })
    await userEvent.keyboard('987')
    expect(await pending).toEqual({ code: '987' })
  })
})

describe('rating()', () => {
  it('is a radio group of stars with a numeric value', async () => {
    const pending = form({
      title: 'Rate us',
      fields: { score: rating({ label: 'Score', required: true }) },
    })
    expectTypeOf(pending).toEqualTypeOf<Promise<{ score: number | null } | null>>()
    const radios = top().querySelectorAll<HTMLInputElement>('.la-rating-input')
    expect(radios).toHaveLength(5)
    expect(radios[2]?.getAttribute('aria-label')).toBe('3 of 5')
    expect(top().querySelector('[data-la-field="score"]')?.tagName).toBe('FIELDSET')

    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('score')).toBeTruthy()

    // Clicking a star picks it.
    await userEvent.click(top().querySelectorAll<HTMLElement>('.la-rating-star')[3] as HTMLElement)
    expect(radios[3]?.checked).toBe(true)
    // Arrow keys move like any radio group. (Safari does not focus a clicked radio, so focus it.)
    radios[3]?.focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(radios[2]?.checked).toBe(true)
    await userEvent.click(action('confirm'))
    expect(await pending).toEqual({ score: 3 })
  })
})

describe('tags()', () => {
  it('adds on Enter and comma, removes with Backspace and the × button', async () => {
    const pending = form({
      title: 'Labels',
      fields: { labels: tags({ label: 'Labels', value: ['bug'] }) },
    })
    expectTypeOf(pending).toEqualTypeOf<Promise<{ labels: string[] } | null>>()
    const input = top().querySelector<HTMLInputElement>('.la-tags-input') as HTMLInputElement
    const chips = (): string[] =>
      [...top().querySelectorAll('.la-tag > span')].map((chip) => chip.textContent ?? '')

    expect(chips()).toEqual(['bug'])
    input.focus()
    await userEvent.keyboard('ui{Enter}docs,ux,')
    expect(chips()).toEqual(['bug', 'ui', 'docs', 'ux'])
    // Enter with text adds a tag instead of submitting.
    expect(top().open).toBe(true)

    await userEvent.keyboard('{Backspace}')
    expect(chips()).toEqual(['bug', 'ui', 'docs'])
    const remove = top().querySelector<HTMLButtonElement>('.la-tag-remove')
    expect(remove?.getAttribute('aria-label')).toBe('Remove bug')
    await userEvent.click(remove as HTMLButtonElement)
    expect(chips()).toEqual(['ui', 'docs'])

    // Text still being typed is kept on submit.
    input.focus()
    await userEvent.keyboard('later')
    await userEvent.click(action('confirm'))
    expect(await pending).toEqual({ labels: ['ui', 'docs', 'later'] })
  })

  it('reports a missing required value', async () => {
    const pending = form({
      title: 'Labels',
      fields: { labels: tags({ label: 'Labels', required: true }) },
    })
    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('labels')).toBe('Please fill out this field.')
    await userEvent.click(action('cancel'))
    expect(await pending).toBeNull()
  })
})
