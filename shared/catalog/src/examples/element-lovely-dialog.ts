import 'lovely-alert/elements'
import type { LovelyDialogElement } from 'lovely-alert/elements'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'element-lovely-dialog',
  title: '<lovely-dialog> element',
  description:
    'Declarative dialogs for plain HTML. A button with commandfor + command="--open" opens it; named controls inside become the value.',
  category: 'elements',
  tags: ['custom element', 'web component', 'html', 'declarative', 'commandfor', 'no build'],
  async run() {
    // Usually written straight in your HTML:
    document.body.insertAdjacentHTML(
      'beforeend',
      `<button commandfor="rename" command="--open">Rename</button>
       <lovely-dialog id="rename" heading="Rename file" confirm="Save" cancel="Cancel">
         <label>File name <input name="name" value="report.pdf" required></label>
       </lovely-dialog>`,
    )
    const element = document.querySelector<LovelyDialogElement>('lovely-dialog#rename')
    element?.addEventListener('close', (event) => console.log((event as CustomEvent).detail))
    // Or let the button open it; show() also works from code and resolves with the result.
    const result = await element?.show()
    console.log(result) // { status: 'confirmed', value: { name: 'report.pdf' } }
    element?.previousElementSibling?.remove()
    element?.remove()
  },
})
