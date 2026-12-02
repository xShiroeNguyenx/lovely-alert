import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SPRINGS, springDuration, springPosition, springTokensCss, springToLinear } from './spring'

describe('springPosition', () => {
  it('starts at 0 and settles at 1', () => {
    for (const config of Object.values(SPRINGS)) {
      expect(springPosition(0, config)).toBe(0)
      expect(springPosition(5, config)).toBeCloseTo(1, 5)
    }
  })

  it('overshoots only when underdamped', () => {
    const peak = (config: { stiffness: number; damping: number }) =>
      Math.max(...Array.from({ length: 2000 }, (_, ms) => springPosition(ms / 1000, config)))
    expect(peak({ stiffness: 300, damping: 10 })).toBeGreaterThan(1.05)
    expect(peak({ stiffness: 100, damping: 20 })).toBeLessThanOrEqual(1) // critically damped
    expect(peak({ stiffness: 100, damping: 40 })).toBeLessThanOrEqual(1) // overdamped
  })

  it('rejects impossible springs', () => {
    expect(() => springPosition(0.1, { stiffness: 0, damping: 10 })).toThrow(RangeError)
    expect(() => springPosition(0.1, { stiffness: 100, damping: -1 })).toThrow(RangeError)
  })
})

describe('springToLinear', () => {
  it('stiffer springs settle sooner', () => {
    expect(springDuration({ stiffness: 600, damping: 40 })).toBeLessThan(
      springDuration({ stiffness: 100, damping: 16 }),
    )
  })

  it('emits a linear() easing that begins at 0 and ends at exactly 1', () => {
    const { easing, duration } = springToLinear(SPRINGS.snappy)
    expect(duration).toBeGreaterThan(100)
    expect(duration).toBeLessThan(1500)
    const stops = easing.slice('linear('.length, -1).split(', ').map(Number)
    expect(stops[0]).toBe(0)
    expect(stops.at(-1)).toBe(1)
    expect(stops.every(Number.isFinite)).toBe(true)
  })
})

describe('spring tokens', () => {
  it('styles/springs.css matches the generator (run `pnpm gen:springs` if this fails)', () => {
    const onDisk = readFileSync(new URL('../styles/springs.css', import.meta.url), 'utf8')
    expect(onDisk.replace(/\r\n/g, '\n')).toBe(springTokensCss())
  })
})
