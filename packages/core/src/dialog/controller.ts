import { releaseContent } from '../content'
import { enter, leave, prefersReducedMotion, presentsAsSheet, readSpring } from '../motion/morph'
import { settled } from '../motion/settle'
import { adoptStyles, hasDOM, messages, mountTarget, type Scope } from '../scope'
import { BASE_CSS } from '../styles/base'
import dialogCss from '../styles/dialog.css?inline'
import { isOutside, resolveDismissible } from './dismiss'
import { sheetOffset, sheetShouldClose } from './drag'
import { type ActionName, createDialog, renderDialog, type SurfaceParts } from './render'
import type { DialogHandle, DialogOptions, DialogResult, DismissReason } from './types'

type State = 'pending' | 'open' | 'closing' | 'closed'

function resolveOrigin(from: DialogOptions['from']): Element | null {
  if (from === false || from === null) return null
  if (from instanceof Element) return from
  if (from instanceof Event) {
    const target = from.currentTarget ?? from.target
    return target instanceof Element ? target : null
  }
  // Nothing given: the element the user just activated is usually still focused.
  const active = document.activeElement
  return active && active !== document.body ? active : null
}

/** Mark each open dialog with its depth so CSS can recede the ones underneath. */
function restack(scope: Scope): void {
  scope.dialogs.forEach((overlay, index) => {
    overlay.element.dataset.laDepth = String(index)
    overlay.element.toggleAttribute('data-la-covered', index < scope.dialogs.length - 1)
  })
}

function syncScrollLock(scope: Scope): void {
  if (scope.config.scrollLock === false) return
  const root = document.documentElement
  if (scope.dialogs.length > 0) {
    if (root.hasAttribute('data-la-scroll-lock')) return
    // Keep the scrollbar's space reserved so the page does not shift sideways.
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable'
    root.setAttribute('data-la-scroll-lock', '')
  } else if (root.hasAttribute('data-la-scroll-lock')) {
    root.removeAttribute('data-la-scroll-lock')
    root.style.removeProperty('scrollbar-gutter')
  }
}

export function openDialog<T = unknown>(scope: Scope, options: DialogOptions<T>): DialogHandle<T> {
  if (!hasDOM()) {
    return {
      element: null,
      result: Promise.resolve({ status: 'dismissed', reason: 'unavailable' }),
      update() {},
      close() {},
      dismiss() {},
    }
  }

  let current = options
  let state: State = 'pending'
  let busy = false
  let pressedBackdrop = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let parts: SurfaceParts = {
    error: document.createElement('div'),
    status: document.createElement('div'),
    buttons: {},
  }
  let settle!: (result: DialogResult<T>) => void
  const result = new Promise<DialogResult<T>>((resolve) => {
    settle = resolve
  })

  const origin = resolveOrigin(options.from)
  const { dialog, surface } = createDialog()
  const text = () => messages(scope)
  const ways = () => resolveDismissible(current.dismissible, current.role)

  const render = (): void => {
    parts = renderDialog(dialog, surface, current as DialogOptions, scope.config, text())
  }

  const setBusy = (on: boolean): void => {
    busy = on
    dialog.toggleAttribute('data-la-busy', on)
    parts.status.textContent = on ? text().loading : ''
    for (const [name, button] of Object.entries(parts.buttons)) {
      // aria-disabled (not disabled) keeps focus where it is while the action runs.
      if (name === 'confirm') button.setAttribute('aria-busy', String(on))
      else button.setAttribute('aria-disabled', String(on))
    }
  }

  const showError = (error: unknown): void => {
    const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
    parts.error.textContent = message || text().error
    parts.error.hidden = false
  }

  const finish = async (outcome: DialogResult<T>): Promise<void> => {
    if (state === 'closing' || state === 'closed') return
    const wasOpen = state === 'open'
    state = 'closing'
    clearTimeout(timer)
    current.signal?.removeEventListener('abort', onAbort)

    // `dialog.open` is false if the browser already closed it; then there is nothing to animate.
    if (wasOpen && dialog.open) {
      dialog.dataset.laState = 'closing'
      notify()
      await leave(surface, origin)
      await settled(dialog, '::backdrop')
      // Closing natively is what hands focus back to the element that had it.
      if (dialog.open) dialog.close()
    }
    const hadFocus = dialog.contains(document.activeElement)
    dialog.remove()
    releaseContent(dialog)
    // Safari does not focus a button on click, so closing has nothing to hand focus back to and
    // it ends up on <body> (some engines only drop it there once the dialog is removed). Return
    // it to the element the dialog grew out of instead.
    const active = document.activeElement
    const lost = hadFocus || !active || active === document.body
    if (lost && origin instanceof HTMLElement && origin.isConnected) {
      origin.focus({ preventScroll: true })
    }
    const index = scope.dialogs.indexOf(overlay)
    if (index !== -1) scope.dialogs.splice(index, 1)
    restack(scope)
    syncScrollLock(scope)
    state = 'closed'
    settle(outcome)
    current.onClose?.(outcome)
  }

  const dismiss = (reason: DismissReason = 'api'): void => {
    void finish({ status: 'dismissed', reason })
  }

  const confirm = async (): Promise<void> => {
    if (busy || state !== 'open') return
    let value: T | undefined
    if (current.onConfirm) {
      parts.error.hidden = true
      setBusy(true)
      try {
        const returned = await current.onConfirm()
        if (returned === false) {
          setBusy(false)
          return
        }
        value = returned
      } catch (error) {
        setBusy(false)
        showError(error)
        return
      }
    }
    void finish({ status: 'confirmed', value: value as T })
  }

  const deny = async (): Promise<void> => {
    if (current.onDeny && (await current.onDeny()) === false) return
    void finish({ status: 'denied' })
  }

  const onAbort = (): void => dismiss('abort')
  const notify = (): void => {
    for (const watcher of scope.watchers) watcher()
  }

  surface.addEventListener('submit', (event) => {
    event.preventDefault()
    void confirm()
  })

  dialog.addEventListener('pointerdown', (event) => {
    pressedBackdrop = event.target === dialog
  })

  dialog.addEventListener('click', (event) => {
    if (busy || state !== 'open' || !(event.target instanceof Element)) return
    const action = event.target.closest<HTMLElement>('[data-la-action]')?.dataset.laAction as
      | ActionName
      | undefined
    if (action === 'cancel') dismiss('cancel')
    else if (action === 'close') dismiss('close')
    else if (action === 'deny') void deny()
    else if (
      event.target === dialog &&
      pressedBackdrop &&
      ways().outside &&
      isOutside(surface.getBoundingClientRect(), event.clientX, event.clientY)
    ) {
      dismiss('outside')
    }
  })

  // Escape, Android back, etc. We run our own exit instead of the instant native close.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault()
    if (!busy && ways().escape) dismiss('escape')
  })

  // The browser can still force a dialog closed; never leave the promise hanging.
  dialog.addEventListener('close', () => {
    if (state === 'open') dismiss('escape')
  })

  // Bottom sheets: drag down to dismiss. Only from the grabber and the header, so content can scroll.
  let drag: { startY: number; lastY: number; lastTime: number; velocity: number } | null = null
  const canDrag = (): boolean => {
    const allowed = ways()
    return (
      state === 'open' && !busy && (allowed.escape || allowed.outside) && presentsAsSheet(surface)
    )
  }
  surface.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !(event.target instanceof Element) || !canDrag()) return
    if (!event.target.closest('.la-grabber, .la-icon, .la-content')) return
    if (event.target.closest('button, a, input, select, textarea, [contenteditable]')) return
    drag = { startY: event.clientY, lastY: event.clientY, lastTime: event.timeStamp, velocity: 0 }
    try {
      surface.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointers cannot be captured; the drag still works over the surface.
    }
  })
  surface.addEventListener('pointermove', (event) => {
    if (!drag) return
    const elapsed = event.timeStamp - drag.lastTime
    if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed
    drag.lastY = event.clientY
    drag.lastTime = event.timeStamp
    const offset = sheetOffset(drag.lastY - drag.startY)
    dialog.setAttribute('data-la-dragging', '')
    surface.style.transform = `translateY(${offset}px)`
    // The backdrop fades as the sheet goes down (::backdrop inherits from the dialog).
    const progress = Math.max(0, Math.min(1, offset / surface.offsetHeight))
    dialog.style.setProperty('--la-drag', String(progress))
  })
  const release = (allowClose: boolean): void => {
    if (!drag) return
    const distance = drag.lastY - drag.startY
    const close = allowClose && sheetShouldClose(distance, drag.velocity, surface.offsetHeight)
    drag = null
    dialog.removeAttribute('data-la-dragging')
    if (close) {
      // leave() animates from wherever the sheet is now.
      dismiss('drag')
      return
    }
    dialog.style.removeProperty('--la-drag')
    const from = surface.style.transform
    surface.style.removeProperty('transform')
    if (from && !prefersReducedMotion()) {
      surface.animate({ transform: [from, 'none'] }, readSpring(surface, 'soft'))
    }
  }
  surface.addEventListener('pointerup', () => release(true))
  surface.addEventListener('pointercancel', () => release(false))

  const overlay = { element: dialog as HTMLElement, result, dismiss }

  const show = (): void => {
    if (state !== 'pending') return
    adoptStyles(scope, 'tokens', BASE_CSS)
    adoptStyles(scope, 'dialog', dialogCss)
    render()
    mountTarget(scope).append(dialog)
    scope.dialogs.push(overlay)
    syncScrollLock(scope)
    dialog.showModal()
    state = 'open'
    restack(scope)
    enter(surface, origin)
    notify()
    if (current.timer !== undefined) timer = setTimeout(() => dismiss('timer'), current.timer)
    current.onOpen?.(dialog)
  }

  if (options.signal?.aborted) {
    dismiss('abort')
  } else {
    options.signal?.addEventListener('abort', onAbort)
    const stacking = options.stacking ?? 'stack'
    if (stacking === 'replace') {
      for (const other of [...scope.dialogs]) other.dismiss('replaced')
    }
    if (stacking === 'queue') {
      // Chain on the scope so several queued dialogs open strictly one after another.
      scope.queue = (scope.queue ?? Promise.resolve())
        .then(() => Promise.allSettled(scope.dialogs.map((other) => other.result)))
        .then(() => {
          show()
          return result
        })
    } else {
      show()
    }
  }

  return {
    element: dialog,
    result,
    update(patch) {
      current = { ...current, ...patch }
      if (state !== 'open') return
      const active = document.activeElement
      const focused = (
        active instanceof HTMLElement && surface.contains(active)
          ? active.dataset.laAction
          : undefined
      ) as ActionName | undefined
      const before = surface.offsetHeight
      // Content was swapped in place: do not replay the entrance stagger.
      dialog.setAttribute('data-la-updated', '')
      render()
      busy = false
      dialog.removeAttribute('data-la-busy')

      // New fields take focus; otherwise keep it on the same action, or at least inside the dialog.
      const field = surface.querySelector<HTMLElement>('[autofocus]:not(button)')
      const button = focused ? parts.buttons[focused] : undefined
      if (field) field.focus()
      else if (button) button.focus()
      else if (!surface.contains(document.activeElement)) {
        ;(surface.querySelector<HTMLElement>('[autofocus]') ?? dialog).focus()
      }

      // Spring to the new height instead of jumping.
      const after = surface.offsetHeight
      if (after !== before && !prefersReducedMotion()) {
        surface.animate({ blockSize: [`${before}px`, `${after}px`] }, readSpring(surface, 'snappy'))
      }
    },
    close(value) {
      void finish({ status: 'confirmed', value: value as T })
    },
    dismiss,
  }
}
