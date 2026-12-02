import { describe, expect, it } from 'vitest'
import { format } from '../i18n'
import { firstInvalid, sortIssues, sortReturned } from './validate'

const names = ['email', 'password']

describe('sortIssues', () => {
  it('assigns issues to fields by their first path segment', () => {
    expect(
      sortIssues(
        [
          { message: 'Bad email', path: ['email'] },
          { message: 'Too short', path: [{ key: 'password' }, 0] },
        ],
        names,
      ),
    ).toEqual({ fields: { email: 'Bad email', password: 'Too short' }, form: [] })
  })

  it('keeps the first issue per field', () => {
    expect(
      sortIssues(
        [
          { message: 'first', path: ['email'] },
          { message: 'second', path: ['email'] },
        ],
        names,
      ).fields,
    ).toEqual({ email: 'first' })
  })

  it('treats issues without a known field as form errors', () => {
    expect(
      sortIssues([{ message: 'Passwords differ' }, { message: 'Unknown', path: ['nope'] }], names),
    ).toEqual({ fields: {}, form: ['Passwords differ', 'Unknown'] })
  })
})

describe('sortReturned', () => {
  it('ignores "nothing wrong" results', () => {
    for (const value of [undefined, null, true, '', {}]) {
      expect(sortReturned(value as never, names)).toEqual({ fields: {}, form: [] })
    }
  })

  it('a string is a form error; an object maps fields and skips empty messages', () => {
    expect(sortReturned('Server said no', names)).toEqual({ fields: {}, form: ['Server said no'] })
    expect(sortReturned({ email: 'Taken', password: undefined, other: 'Hm' }, names)).toEqual({
      fields: { email: 'Taken' },
      form: ['Hm'],
    })
  })
})

describe('firstInvalid', () => {
  it('follows form order, not error order', () => {
    expect(firstInvalid(names, { password: 'x', email: 'y' })).toBe('email')
    expect(firstInvalid(names, {})).toBeUndefined()
  })
})

describe('format', () => {
  it('fills placeholders and blanks unknown ones', () => {
    expect(format('Step {current} of {total}', { current: 2, total: 3 })).toBe('Step 2 of 3')
    expect(format('{missing}!', {})).toBe('!')
  })
})
