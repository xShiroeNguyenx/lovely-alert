import { describe, expect, it } from 'vitest'
import { addToast, EMPTY, removeToast, type ToastState, updateToast } from './store'

interface T {
  id: string
  title?: string
}
const ids = (state: ToastState<T>) => ({
  active: state.active.map((t) => t.id),
  queued: state.queued.map((t) => t.id),
})
const fill = (names: string[], max: number): ToastState<T> =>
  names.reduce<ToastState<T>>((state, id) => addToast(state, { id }, max), EMPTY)

describe('addToast', () => {
  it('shows toasts until the limit, then queues in arrival order', () => {
    expect(ids(fill(['a', 'b', 'c', 'd', 'e'], 3))).toEqual({
      active: ['a', 'b', 'c'],
      queued: ['d', 'e'],
    })
  })

  it('replaces a toast with the same id in place instead of adding a second one', () => {
    const state = addToast(fill(['a', 'b', 'c', 'd'], 3), { id: 'b', title: 'new' }, 3)
    expect(ids(state)).toEqual({ active: ['a', 'b', 'c'], queued: ['d'] })
    expect(state.active[1]).toEqual({ id: 'b', title: 'new' })
    const queued = addToast(state, { id: 'd', title: 'waiting' }, 3)
    expect(queued.queued[0]).toEqual({ id: 'd', title: 'waiting' })
  })

  it('does not mutate the previous state', () => {
    const before = fill(['a'], 3)
    addToast(before, { id: 'b' }, 3)
    expect(ids(before)).toEqual({ active: ['a'], queued: [] })
  })
})

describe('removeToast', () => {
  it('promotes the oldest queued toast into the freed slot', () => {
    const state = removeToast(fill(['a', 'b', 'c', 'd', 'e'], 3), 'b', 3)
    expect(ids(state)).toEqual({ active: ['a', 'c', 'd'], queued: ['e'] })
  })

  it('can remove a toast that is still waiting', () => {
    const state = removeToast(fill(['a', 'b', 'c', 'd', 'e'], 3), 'd', 3)
    expect(ids(state)).toEqual({ active: ['a', 'b', 'c'], queued: ['e'] })
  })

  it('returns the same state for an unknown id', () => {
    const state = fill(['a'], 3)
    expect(removeToast(state, 'nope', 3)).toBe(state)
  })
})

describe('updateToast', () => {
  it('merges a patch into active and queued toasts alike', () => {
    const state = fill(['a', 'b'], 1)
    expect(updateToast(state, 'a', { title: 'x' }).active[0]).toEqual({ id: 'a', title: 'x' })
    expect(updateToast(state, 'b', { title: 'y' }).queued[0]).toEqual({ id: 'b', title: 'y' })
    expect(updateToast(state, 'nope', { title: 'z' })).toBe(state)
  })
})
