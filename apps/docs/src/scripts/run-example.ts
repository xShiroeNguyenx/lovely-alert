// "Run" buttons for catalog examples. The examples module (the real, type-checked example code)
// loads on the first click only.
import { toast } from 'lovely-alert'
import { describeError } from '../lib/code'
import { resetLovely } from './site'

type ExamplesModule = typeof import('@lovely-alert/catalog/examples')
let examples: Promise<ExamplesModule> | undefined

document.addEventListener('click', async (event) => {
  const button = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-run-example]')
  if (!button || button.getAttribute('aria-busy') === 'true') return
  const id = button.dataset.runExample ?? ''
  // Safari does not focus buttons on click; the dialog grows out of the focused element.
  button.focus()
  button.setAttribute('aria-busy', 'true')
  try {
    examples ??= import('@lovely-alert/catalog/examples')
    const { examples: list } = await examples
    const example = list.find((entry) => entry.id === id)
    if (!example) throw new Error(`Unknown example "${id}".`)
    await example.run()
  } catch (error) {
    toast.error('The example failed', { description: describeError(error) })
  } finally {
    button.removeAttribute('aria-busy')
    resetLovely()
  }
})
