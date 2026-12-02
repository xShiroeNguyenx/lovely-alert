import { describe, expect, it } from 'vitest'
import { SWIPE_DISTANCE, swipeOutcome } from './gesture'

describe('swipeOutcome', () => {
  it('dismisses in the drag direction once past the distance threshold', () => {
    expect(swipeOutcome(SWIPE_DISTANCE, 0)).toBe(1)
    expect(swipeOutcome(-SWIPE_DISTANCE - 40, 0)).toBe(-1)
  })

  it('springs back from a short, slow drag', () => {
    expect(swipeOutcome(30, 0.1)).toBe(0)
    expect(swipeOutcome(-30, -0.1)).toBe(0)
    expect(swipeOutcome(0, 2)).toBe(0)
  })

  it('dismisses on a quick flick even over a short distance', () => {
    expect(swipeOutcome(30, 0.9)).toBe(1)
    expect(swipeOutcome(-30, -0.9)).toBe(-1)
  })

  it('ignores a flick back towards the resting position', () => {
    expect(swipeOutcome(30, -0.9)).toBe(0)
  })

  it('ignores a twitch that barely moved', () => {
    expect(swipeOutcome(4, 3)).toBe(0)
  })
})
