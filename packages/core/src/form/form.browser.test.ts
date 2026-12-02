import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { form, prompt, type StandardSchemaV1, steps } from '../index'

const top = (): HTMLDialogElement => {
  const element = [...document.querySelectorAll<HTMLDialogElement>('dialog.la-dialog')].at(-1)
  if (!element) throw new Error('no dialog is open')
  return element
}
const action = (name: string): HTMLButtonElement => {
  const button = top().querySelector<HTMLButtonElement>(`[data-la-action="${name}"]`)
  if (!button) throw new Error(`no "${name}" button`)
  return button
}
const field = (name: string): HTMLElement => {
  const element = top().querySelector<HTMLElement>(`[data-la-field="${name}"]`)
  if (!element) throw new Error(`no field "${name}"`)
  return element
}
const control = <E extends HTMLElement = HTMLInputElement>(name: string): E => {
  const element = field(name).querySelector<E>('input, select, textarea')
  if (!element) throw new Error(`no control in "${name}"`)
  return element
}
const errorOf = (name: string): string | null => {
  const error = field(name).querySelector<HTMLElement>('.la-field-error')
  return error && !error.hidden ? error.textContent : null
}

/** A minimal Standard Schema, the way Zod/Valibot expose one. */
function schema<O>(
  check: (
    value: Record<string, unknown>,
  ) => { value: O } | { issues: { message: string; path?: string[] }[] },
): StandardSchemaV1<unknown, O> {
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: async (value) => check(value as Record<string, unknown>),
    },
  }
}

afterEach(() => {
  for (const element of document.querySelectorAll('dialog')) element.remove()
  document.documentElement.removeAttribute('data-la-scroll-lock')
})

describe('form()', () => {
  it('renders labelled fields, focuses the first and resolves with typed values', async () => {
    const pending = form({
      title: 'New project',
      fields: {
        name: { label: 'Name', required: true },
        seats: { type: 'number', label: 'Seats', value: 3 },
        plan: { type: 'select', label: 'Plan', options: ['Free', 'Pro'], value: 'Pro' },
        size: { type: 'radio', label: 'Size', options: ['S', 'M', 'L'], value: 'M' },
        notify: { type: 'switch', label: 'Notify me' },
      },
    })
    expectTypeOf(pending).toEqualTypeOf<
      Promise<{
        name: string
        seats: number | null
        plan: string
        size: string
        notify: boolean
      } | null>
    >()

    const name = control('name')
    expect(document.activeElement).toBe(name)
    const label = top().querySelector(`label[for="${name.id}"]`)
    expect(label?.textContent).toBe('Name')
    expect(field('size').tagName).toBe('FIELDSET')
    expect(control('notify').getAttribute('role')).toBe('switch')

    await userEvent.fill(name, '  Apollo  ')
    await userEvent.click(control('notify'))
    // Enter from a text field submits. (Safari does not focus a clicked checkbox, so go back first.)
    name.focus()
    await userEvent.keyboard('{Enter}')
    expect(await pending).toEqual({
      name: 'Apollo',
      seats: 3,
      plan: 'Pro',
      size: 'M',
      notify: true,
    })
  })

  it('shows the browser verdict next to the field, focuses it, and clears it on input', async () => {
    const pending = form({
      title: 'Invite',
      fields: {
        email: { type: 'email', label: 'Email', required: true },
      },
    })
    await userEvent.click(action('confirm'))
    const email = control('email')
    await expect.poll(() => errorOf('email')).toBeTruthy()
    expect(email.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(email)
    expect(email.getAttribute('aria-describedby')).toContain(`${email.id}-error`)

    await userEvent.fill(email, 'not-an-email')
    expect(errorOf('email')).toBeNull()
    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('email')).toBeTruthy()

    await userEvent.fill(email, 'ada@example.com')
    await userEvent.click(action('confirm'))
    expect(await pending).toEqual({ email: 'ada@example.com' })
  })

  it('treats whitespace-only text as empty for required fields', async () => {
    const pending = form({ title: 'Name', fields: { name: { label: 'Name', required: true } } })
    await userEvent.fill(control('name'), '   ')
    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('name')).toBe('Please fill out this field.')
    await userEvent.click(action('cancel'))
    expect(await pending).toBeNull()
  })

  it('runs async field validation with the confirm button busy meanwhile', async () => {
    let release!: () => void
    const check = vi.fn(
      (value: string) =>
        new Promise<string | undefined>((resolve) => {
          release = () => resolve(value === 'taken' ? 'That name is taken.' : undefined)
        }),
    )
    const pending = form({
      title: 'Handle',
      fields: { handle: { label: 'Handle', validate: check } },
    })
    await userEvent.fill(control('handle'), 'taken')
    await userEvent.click(action('confirm'))
    expect(action('confirm').getAttribute('aria-busy')).toBe('true')
    release()
    await expect.poll(() => errorOf('handle')).toBe('That name is taken.')
    expect(action('confirm').getAttribute('aria-busy')).toBe('false')

    await userEvent.fill(control('handle'), 'free')
    await userEvent.click(action('confirm'))
    release()
    expect(await pending).toEqual({ handle: 'free' })
  })

  it('maps schema issues onto fields and resolves with the schema output', async () => {
    const pending = form({
      title: 'Sign up',
      fields: {
        password: { type: 'password', label: 'Password' },
        repeat: { type: 'password', label: 'Repeat' },
      },
      schema: schema<{ password: string; strong: boolean }>((value) => {
        if (String(value.password).length < 8) {
          return { issues: [{ message: 'At least 8 characters.', path: ['password'] }] }
        }
        if (value.password !== value.repeat) return { issues: [{ message: 'Passwords differ.' }] }
        return { value: { password: String(value.password), strong: true } }
      }),
    })
    expectTypeOf(pending).toEqualTypeOf<Promise<{ password: string; strong: boolean } | null>>()

    await userEvent.fill(control('password'), 'short')
    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('password')).toBe('At least 8 characters.')

    await userEvent.fill(control('password'), 'long-enough')
    await userEvent.fill(control('repeat'), 'different')
    await userEvent.click(action('confirm'))
    // Not about one field: shown in the dialog's own error slot.
    const formError = top().querySelector<HTMLElement>('.la-error')
    await expect.poll(() => formError?.hidden).toBe(false)
    expect(formError?.textContent).toBe('Passwords differ.')

    await userEvent.fill(control('repeat'), 'long-enough')
    await userEvent.click(action('confirm'))
    expect(await pending).toEqual({ password: 'long-enough', strong: true })
  })

  it('form-level validate can target fields; onSubmit false keeps it open', async () => {
    const onSubmit = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(undefined)
    const pending = form({
      title: 'Range',
      fields: {
        from: { type: 'number', label: 'From' },
        to: { type: 'number', label: 'To' },
      },
      validate: ({ from, to }) =>
        from !== null && to !== null && from > to ? { to: 'Must be after "from".' } : undefined,
      onSubmit,
    })
    await userEvent.fill(control('from'), '5')
    await userEvent.fill(control('to'), '2')
    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('to')).toBe('Must be after "from".')
    expect(onSubmit).not.toHaveBeenCalled()

    await userEvent.fill(control('to'), '9')
    await userEvent.click(action('confirm'))
    await expect.poll(() => onSubmit.mock.calls.length).toBe(1)
    expect(top().open).toBe(true)
    await userEvent.click(action('confirm'))
    expect(await pending).toEqual({ from: 5, to: 9 })
  })

  it('ignores backdrop clicks so typed input is never lost by accident', async () => {
    const pending = form({ title: 'Draft', fields: { text: { type: 'textarea', label: 'Text' } } })
    const element = top()
    await userEvent.click(element, { position: { x: 4, y: 4 } })
    expect(element.dataset.laState).toBeUndefined()
    await userEvent.keyboard('{Escape}')
    expect(await pending).toBeNull()
  })
})

describe('prompt()', () => {
  it('asks for one trimmed value, labelled by the title', async () => {
    const pending = prompt({ title: 'Rename file', value: 'draft.txt' })
    expectTypeOf(pending).toEqualTypeOf<Promise<string | null>>()
    const input = top().querySelector<HTMLInputElement>('input') as HTMLInputElement
    expect(document.activeElement).toBe(input)
    const title = top().querySelector('.la-title')
    expect(input.getAttribute('aria-labelledby')).toBe(title?.id)
    await userEvent.fill(input, '  final.txt ')
    await userEvent.keyboard('{Enter}')
    expect(await pending).toBe('final.txt')
  })

  it('resolves null when cancelled and validates before resolving', async () => {
    expect(
      await (async () => {
        const pending = prompt('Name?')
        await userEvent.click(action('cancel'))
        return pending
      })(),
    ).toBeNull()

    const pending = prompt({
      title: 'Pick a number',
      input: { type: 'number', min: 1, max: 10 },
      validate: (value) => (value === 7 ? 'Not seven.' : undefined),
    })
    expectTypeOf(pending).toEqualTypeOf<Promise<number | null>>()
    const input = top().querySelector<HTMLInputElement>('input') as HTMLInputElement
    await userEvent.fill(input, '7')
    await userEvent.keyboard('{Enter}')
    const error = top().querySelector<HTMLElement>('.la-field-error')
    await expect.poll(() => error?.textContent).toBe('Not seven.')
    await userEvent.fill(input, '4')
    await userEvent.keyboard('{Enter}')
    expect(await pending).toBe(4)
  })
})

describe('steps()', () => {
  it('moves through steps in one dialog, keeps values on Back, and resolves with every step', async () => {
    const pending = steps([
      { title: 'Account', fields: { email: { type: 'email', label: 'Email', required: true } } },
      { title: 'Profile', fields: { name: { label: 'Name', required: true } } },
    ])
    expectTypeOf(pending).toEqualTypeOf<Promise<[{ email: string }, { name: string }] | null>>()
    const dialogElement = top()
    const eyebrow = (): string | undefined =>
      top().querySelector('.la-eyebrow')?.textContent?.replace(/\s+/g, ' ').trim()

    expect(eyebrow()).toBe('Step 1 of 2')
    expect(top().querySelector('[data-la-action="deny"]')).toBeNull()

    // Next is blocked until the step is valid.
    await userEvent.click(action('confirm'))
    await expect.poll(() => errorOf('email')).toBeTruthy()
    await userEvent.fill(control('email'), 'ada@example.com')
    await userEvent.click(action('confirm'))

    await expect.poll(eyebrow).toBe('Step 2 of 2')
    expect(top()).toBe(dialogElement)
    expect(top().querySelector('.la-title')?.textContent).toBe('Profile')
    expect(document.activeElement).toBe(control('name'))
    expect(action('confirm').textContent).toBe('Confirm')

    await userEvent.fill(control('name'), 'Ada')
    await userEvent.click(action('deny'))
    await expect.poll(eyebrow).toBe('Step 1 of 2')
    expect(control('email').value).toBe('ada@example.com')

    await userEvent.click(action('confirm'))
    await expect.poll(eyebrow).toBe('Step 2 of 2')
    expect(control('name').value).toBe('Ada')
    await userEvent.click(action('confirm'))
    expect(await pending).toEqual([{ email: 'ada@example.com' }, { name: 'Ada' }])
  })
})
