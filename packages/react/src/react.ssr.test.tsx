import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Dialog, LovelyProvider, Toaster, useConfirm, VERSION } from './index'

function Ask(): null {
  useConfirm()
  return null
}

describe('server rendering', () => {
  it('imports without a DOM and renders nothing for overlays', () => {
    expect(typeof document).toBe('undefined')
    expect(VERSION).toMatch(/^\d/)
    const markup = renderToString(
      <LovelyProvider>
        <Toaster position="top-center" />
        <Ask />
        <main>page</main>
        <Dialog open title="Hello">
          body
        </Dialog>
      </LovelyProvider>,
    )
    expect(markup).toBe('<main>page</main>')
  })
})
