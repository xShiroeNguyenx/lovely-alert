import type { RenderContent } from 'lovely-alert'

/**
 * A layout-neutral element that framework content renders into. It is created once and
 * moved between slots: the core rebuilds every slot when a dialog or toast updates, and
 * moving the host keeps the rendered tree (and its state) alive across those rebuilds.
 */
export function createHost(): HTMLElement {
  const host = document.createElement('div')
  host.style.display = 'contents'
  host.dataset.laHost = ''
  return host
}

/**
 * Content that places `host` into the slot. `release` runs once the host is no longer
 * wanted: when its slot is cleaned up without the host having moved on to a new slot
 * (the overlay closed, or this content was replaced by different content).
 */
export function hostContent(host: HTMLElement, release?: () => void): RenderContent {
  return (slot) => {
    slot.append(host)
    return () => {
      // An update renders the new slot (moving the host there) before cleaning up the old
      // one; only a host still sitting in the old slot is really being let go.
      if (host.parentNode !== slot) return
      host.remove()
      release?.()
    }
  }
}

/**
 * Content that mounts something into a host the first time it is shown and unmounts it
 * once the host is let go. Showing it again after that mounts it afresh.
 */
export function mountedContent(mount: (host: HTMLElement) => () => void): RenderContent {
  let host: HTMLElement | undefined
  let unmount: (() => void) | undefined
  return (slot) => {
    if (!host) {
      host = createHost()
      unmount = mount(host)
    }
    const current = host
    return hostContent(current, () => {
      if (host !== current) return
      host = undefined
      unmount?.()
      unmount = undefined
    })(slot)
  }
}
