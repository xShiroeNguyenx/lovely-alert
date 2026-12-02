/**
 * Content model. A plain string is ALWAYS inserted as text, so user data can
 * never become markup by accident. Markup has to be opted into explicitly:
 *  - a DOM `Node` you built yourself
 *  - a render function that fills the slot, and may return a cleanup function
 *    (called when the content is replaced or the overlay goes away)
 *  - `html(string)`: sanitized by the browser's Sanitizer API
 *  - `trusted(value)`: inserted as-is; you vouch for it (accepts TrustedHTML)
 */
const KIND = Symbol('lovely-alert.content')

export interface MarkupContent {
  readonly [KIND]: 'sanitized' | 'trusted'
  readonly value: unknown
}

export type Cleanup = () => void

/**
 * Fills a slot. Return a cleanup to undo whatever you set up (unmount a framework
 * component, stop a timer…); it runs when the slot is re-rendered or the overlay closes.
 */
// biome-ignore lint/suspicious/noConfusingVoidType: like useEffect, any `(slot) => void` must fit.
export type RenderContent = (slot: HTMLElement) => void | Cleanup

export type Content = string | number | Node | MarkupContent | RenderContent

/** Cleanups of render functions, by the slot they filled. */
const cleanups = new Map<HTMLElement, Cleanup>()

function release(slot: HTMLElement): void {
  const cleanup = cleanups.get(slot)
  if (!cleanup) return
  cleanups.delete(slot)
  try {
    cleanup()
  } catch (error) {
    // A failing cleanup must not stop the overlay from closing; surface it asynchronously.
    queueMicrotask(() => {
      throw error
    })
  }
}

/** Run the cleanups of every slot inside `root` (or `root` itself). */
export function releaseContent(root: Node): void {
  for (const slot of [...cleanups.keys()]) {
    if (slot === root || root.contains(slot)) release(slot)
  }
}

/** Markup that the browser sanitizes before insertion (scripts and event handlers are dropped). */
export function html(markup: string): MarkupContent {
  return { [KIND]: 'sanitized', value: markup }
}

/**
 * Markup inserted without sanitizing. Only pass values you fully control, or a
 * `TrustedHTML` produced by your Trusted Types policy.
 */
export function trusted(markup: string | { toString(): string }): MarkupContent {
  return { [KIND]: 'trusted', value: markup }
}

export function isMarkup(content: unknown): content is MarkupContent {
  return typeof content === 'object' && content !== null && KIND in content
}

interface SanitizingElement {
  setHTML?: (markup: string) => void
}

/** Fill `slot` with `content`, replacing whatever was there. */
export function setContent(slot: HTMLElement, content: Content | null | undefined): void {
  release(slot)
  slot.replaceChildren()
  if (content === null || content === undefined) return
  if (typeof content === 'string' || typeof content === 'number') {
    slot.textContent = String(content)
  } else if (typeof content === 'function') {
    const cleanup = content(slot)
    if (typeof cleanup === 'function') cleanups.set(slot, cleanup)
  } else if (isMarkup(content)) {
    if (content[KIND] === 'trusted') {
      // A TrustedHTML object passes Trusted Types enforcement; a string needs the app's policy.
      slot.innerHTML = content.value as string
    } else {
      const sanitizing = slot as SanitizingElement
      if (typeof sanitizing.setHTML === 'function') sanitizing.setHTML(String(content.value))
      // No Sanitizer API: degrade to the text of the markup rather than risk raw insertion.
      else slot.textContent = markupToText(String(content.value))
    }
  } else {
    slot.append(content)
  }
}

function markupToText(markup: string): string {
  // DOMParser documents are inert: nothing loads or runs while we read the text out.
  return new DOMParser().parseFromString(markup, 'text/html').body.textContent ?? ''
}
