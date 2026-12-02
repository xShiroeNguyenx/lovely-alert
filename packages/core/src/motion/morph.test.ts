import { describe, expect, it } from 'vitest'
import { morphTransform, REST_TRANSFORM } from './morph'

const surface = { left: 400, top: 200, width: 400, height: 200 }

describe('morphTransform', () => {
  it('is the identity when the origin is the surface itself', () => {
    expect(morphTransform(surface, surface)).toBe('translate(0px, 0px) scale(1, 1)')
  })

  it('moves the centre onto the trigger and scales towards its size', () => {
    const trigger = { left: 100, top: 500, width: 200, height: 100 }
    // centres: trigger (200, 550), surface (600, 300)
    expect(morphTransform(trigger, surface)).toBe('translate(-400px, 250px) scale(0.5, 0.5)')
  })

  it('never squashes below the minimum or stretches above 1', () => {
    const tiny = { left: 0, top: 0, width: 4, height: 4 }
    expect(morphTransform(tiny, surface)).toContain('scale(0.25, 0.25)')
    const huge = { left: 0, top: 0, width: 4000, height: 4000 }
    expect(morphTransform(huge, surface)).toContain('scale(1, 1)')
  })

  it('falls back to the resting entrance for a surface with no size', () => {
    expect(morphTransform(surface, { left: 0, top: 0, width: 0, height: 0 })).toBe(REST_TRANSFORM)
  })
})
