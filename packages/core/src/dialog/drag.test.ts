import { describe, expect, it } from 'vitest'
import { sheetOffset, sheetShouldClose } from './drag'

describe('sheetOffset', () => {
  it('follows a downward drag exactly', () => {
    expect(sheetOffset(0)).toBe(0)
    expect(sheetOffset(120)).toBe(120)
  })

  it('resists an upward pull and never passes the limit', () => {
    expect(sheetOffset(-16)).toBeCloseTo(-10)
    expect(sheetOffset(-16)).toBeGreaterThan(-16)
    expect(sheetOffset(-10_000)).toBe(-28)
  })
})

describe('sheetShouldClose', () => {
  it('closes past 30% of the height, capped at 200px for tall sheets', () => {
    expect(sheetShouldClose(90, 0, 300)).toBe(true)
    expect(sheetShouldClose(80, 0, 300)).toBe(false)
    expect(sheetShouldClose(200, 0, 2000)).toBe(true)
  })

  it('closes on a quick downward flick', () => {
    expect(sheetShouldClose(30, 0.8, 400)).toBe(true)
    expect(sheetShouldClose(10, 0.8, 400)).toBe(false)
  })

  it('never closes from an upward or zero drag', () => {
    expect(sheetShouldClose(0, 3, 400)).toBe(false)
    expect(sheetShouldClose(-50, 3, 400)).toBe(false)
  })
})
