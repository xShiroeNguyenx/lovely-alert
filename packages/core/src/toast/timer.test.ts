import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Countdown } from './timer'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('Countdown', () => {
  it('fires once after its duration', () => {
    const done = vi.fn()
    const countdown = new Countdown(1000, done)
    countdown.resume()
    vi.advanceTimersByTime(999)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledTimes(1)
    expect(countdown.running).toBe(false)
  })

  it('keeps the time already spent across a pause', () => {
    const done = vi.fn()
    const countdown = new Countdown(1000, done)
    countdown.resume()
    vi.advanceTimersByTime(600)
    countdown.pause()
    vi.advanceTimersByTime(5000)
    expect(done).not.toHaveBeenCalled()
    countdown.resume()
    vi.advanceTimersByTime(399)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('never fires after clear()', () => {
    const done = vi.fn()
    const countdown = new Countdown(1000, done)
    countdown.resume()
    countdown.clear()
    countdown.resume()
    vi.advanceTimersByTime(5000)
    expect(done).not.toHaveBeenCalled()
  })
})
