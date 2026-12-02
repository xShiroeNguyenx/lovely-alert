import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { LaDialog, LovelyAlert, Toaster, useConfirm, VERSION } from './index'

describe('server rendering', () => {
  it('imports without a DOM and renders nothing for overlays', async () => {
    expect(typeof document).toBe('undefined')
    expect(VERSION).toMatch(/^\d/)
    const app = createSSRApp({
      setup() {
        useConfirm()
        return () => [
          h(Toaster, { position: 'top-center' }),
          h('main', 'page'),
          h(LaDialog, { open: true, title: 'Hello' }, () => 'body'),
        ]
      },
    })
    app.use(LovelyAlert)
    const markup = await renderToString(app)
    expect(markup).toContain('<main>page</main>')
    expect(markup).not.toContain('body')
    expect(markup).not.toContain('Hello')
  })
})
