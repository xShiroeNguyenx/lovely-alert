import { describe, expect, it } from 'vitest'
import { splitTags } from './tags'

describe('splitTags', () => {
  it('splits on commas and new lines, trimming and dropping empties', () => {
    expect(splitTags(' a, b ,,\nc ', [])).toEqual(['a', 'b', 'c'])
  })

  it('keeps existing tags and never duplicates', () => {
    expect(splitTags('b, c, c', ['a', 'b'])).toEqual(['a', 'b', 'c'])
  })

  it('stops at the maximum', () => {
    expect(splitTags('c, d, e', ['a', 'b'], 3)).toEqual(['a', 'b', 'c'])
  })
})
