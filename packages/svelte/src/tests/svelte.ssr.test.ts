import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import { snippet, VERSION } from '../lib/index.js'
import Page from './fixtures/Page.svelte'

describe('server rendering', () => {
  it('imports without a DOM and renders nothing for overlays', () => {
    expect(typeof document).toBe('undefined')
    expect(VERSION).toMatch(/^\d/)
    expect(typeof snippet).toBe('function')
    const { body } = render(Page)
    expect(body).toContain('<main>page</main>')
    expect(body).not.toContain('Hello')
    expect(body).not.toContain('body<')
  })
})
