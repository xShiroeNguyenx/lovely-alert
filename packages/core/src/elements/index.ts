// Declarative dialogs for plain HTML, no build step needed:
//
//   <button commandfor="delete" command="--open">Delete</button>
//   <lovely-dialog id="delete" heading="Delete project?" tone="danger" confirm="Delete" cancel="Cancel">
//     <p>This cannot be undone.</p>
//   </lovely-dialog>
//
// `command="--open"` uses the browser's invoker commands; older browsers get a click fallback.
import { openDialog } from '../dialog/controller'
import type { DialogOptions, DialogResult, Tone } from '../dialog/types'
import { defaultScope } from '../scope'

const TONES: readonly Tone[] = ['neutral', 'success', 'danger', 'warning', 'info', 'question']

export type LovelyDialogResult = DialogResult<Record<string, FormDataEntryValue> | undefined>

/** `<lovely-dialog>`: its children become the dialog body while it is open. */
export interface LovelyDialogElement extends HTMLElement {
  /** Whether the dialog is currently showing. */
  readonly open: boolean
  /** The last result, also sent as the `detail` of the `close` event. */
  result: LovelyDialogResult | null
  /** Open it. Resolves with the result; named form controls inside become the value. */
  show(from?: Element | null): Promise<LovelyDialogResult>
}

/**
 * The class is created on first use, not at import: `HTMLElement` does not exist on the
 * server, and importing this module during server-side rendering must not throw.
 */
function createElementClass(): new () => LovelyDialogElement {
  return class extends HTMLElement implements LovelyDialogElement {
    #open = false
    result: LovelyDialogResult | null = null

    connectedCallback(): void {
      // The element is only a template: it never renders in place.
      this.hidden = true
      this.addEventListener('command', this.#onCommand as EventListener)
      installFallback()
    }

    disconnectedCallback(): void {
      this.removeEventListener('command', this.#onCommand as EventListener)
    }

    #onCommand = (event: Event & { command?: string; source?: Element | null }): void => {
      if (event.command === '--open' || event.command === 'show-modal') {
        void this.show(event.source ?? null)
      }
    }

    get open(): boolean {
      return this.#open
    }

    async show(from: Element | null = null): Promise<LovelyDialogResult> {
      if (this.#open && this.result) return this.result
      this.#open = true
      const nodes = [...this.childNodes]
      const attribute = (name: string): string | undefined => this.getAttribute(name) ?? undefined
      const toneAttribute = attribute('tone') as Tone | undefined
      const tone = toneAttribute && TONES.includes(toneAttribute) ? toneAttribute : undefined

      const options: DialogOptions<Record<string, FormDataEntryValue> | undefined> = {
        title: attribute('heading'),
        description: attribute('description'),
        tone,
        confirm: attribute('confirm'),
        cancel: attribute('cancel') ?? false,
        presentation: attribute('presentation') as DialogOptions['presentation'],
        dismissible: this.getAttribute('dismissible') !== 'false',
        role: tone === 'danger' ? 'alertdialog' : 'dialog',
        from: from ?? undefined,
        body: nodes.length ? (slot) => slot.append(...nodes) : undefined,
        onConfirm: () => {
          // Looked up now, not while rendering: the body is filled before it is attached.
          const surface = handle.element?.querySelector('form') ?? null
          // Native validation for whatever fields the page put inside.
          if (surface && !surface.reportValidity()) return false
          const entries = surface ? [...new FormData(surface).entries()] : []
          return entries.length ? Object.fromEntries(entries) : undefined
        },
      }

      const handle = openDialog(defaultScope(), options)
      const result = await handle.result
      // Give the children back, so the element can be opened again.
      this.append(...nodes)
      this.#open = false
      this.result = result
      this.dispatchEvent(new CustomEvent('close', { detail: result }))
      return result
    }
  }
}

const isLovelyDialog = (element: Element | null): element is LovelyDialogElement =>
  element?.localName === 'lovely-dialog' &&
  typeof (element as LovelyDialogElement).show === 'function'

let fallbackInstalled = false

/** Browsers without invoker commands: make `commandfor` + `command="--open"` work anyway. */
function installFallback(): void {
  if (fallbackInstalled || 'commandForElement' in HTMLButtonElement.prototype) return
  fallbackInstalled = true
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return
    const button = event.target.closest<HTMLButtonElement>('button[commandfor]')
    const command = button?.getAttribute('command')
    if (!button || (command !== '--open' && command !== 'show-modal')) return
    const target = document.getElementById(button.getAttribute('commandfor') ?? '')
    if (isLovelyDialog(target)) void target.show(button)
  })
}

/** Register the elements. Runs on import in browsers; a no-op on the server; safe to repeat. */
export function defineElements(): void {
  if (typeof customElements === 'undefined' || customElements.get('lovely-dialog')) return
  customElements.define('lovely-dialog', createElementClass())
}

defineElements()

declare global {
  interface HTMLElementTagNameMap {
    'lovely-dialog': LovelyDialogElement
  }
}
