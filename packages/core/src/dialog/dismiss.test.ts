import { describe, expect, it } from 'vitest'
import { isOutside, resolveAction, resolveDismissible } from './dismiss'

describe('resolveDismissible', () => {
  it('lets plain dialogs close on Escape and backdrop clicks', () => {
    expect(resolveDismissible(undefined, 'dialog')).toEqual({ escape: true, outside: true })
    expect(resolveDismissible(true, undefined)).toEqual({ escape: true, outside: true })
  })

  it('does not treat a backdrop click as an answer to an alertdialog', () => {
    expect(resolveDismissible(undefined, 'alertdialog')).toEqual({ escape: true, outside: false })
  })

  it('false blocks everything; an object overrides individual ways out', () => {
    expect(resolveDismissible(false, 'dialog')).toEqual({ escape: false, outside: false })
    expect(resolveDismissible({ outside: true }, 'alertdialog')).toEqual({
      escape: true,
      outside: true,
    })
    expect(resolveDismissible({ escape: false }, 'dialog')).toEqual({
      escape: false,
      outside: true,
    })
  })
})

describe('resolveAction', () => {
  it('uses the fallback label only when the option is left out', () => {
    expect(resolveAction(undefined, 'OK', 'primary')).toEqual({ label: 'OK', variant: 'primary' })
    expect(resolveAction(undefined, null, 'secondary')).toBeNull()
    expect(resolveAction(false, 'OK', 'primary')).toBeNull()
  })

  it('accepts a label or full options', () => {
    expect(resolveAction('Delete', 'OK', 'danger')).toEqual({ label: 'Delete', variant: 'danger' })
    expect(resolveAction({ label: 'Save' }, null, 'primary')).toEqual({
      label: 'Save',
      variant: 'primary',
    })
    expect(resolveAction({ label: 'Save', variant: 'secondary' }, null, 'primary')).toEqual({
      label: 'Save',
      variant: 'secondary',
    })
  })
})

describe('isOutside', () => {
  const box = { left: 10, top: 10, right: 110, bottom: 60 }
  it('treats the edges as inside', () => {
    expect(isOutside(box, 10, 10)).toBe(false)
    expect(isOutside(box, 110, 60)).toBe(false)
    expect(isOutside(box, 50, 30)).toBe(false)
  })
  it('detects every side', () => {
    expect(isOutside(box, 9, 30)).toBe(true)
    expect(isOutside(box, 111, 30)).toBe(true)
    expect(isOutside(box, 50, 9)).toBe(true)
    expect(isOutside(box, 50, 61)).toBe(true)
  })
})
