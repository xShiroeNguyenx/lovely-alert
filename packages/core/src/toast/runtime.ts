import { type Content, releaseContent, setContent } from '../content'
import { createIcon, type IconName } from '../icons'
import { prefersReducedMotion, readSpring } from '../motion/morph'
import {
  adoptStyles,
  hasDOM,
  messages,
  mountTarget,
  type Scope,
  type ToastPosition,
} from '../scope'
import { BASE_CSS } from '../styles/base'
import toastCss from '../styles/toast.css?inline'
import { swipeOutcome } from './gesture'
import { addToast, EMPTY, removeToast, type ToastState, updateToast } from './store'
import { Countdown } from './timer'
import type { ToastDismissReason, ToastHandle, ToastOptions, ToastRecord, ToastTone } from './types'

/** How far each toast behind the front one peeks out while the stack is collapsed (px). */
const PEEK = 10
/** Space between toasts while the stack is expanded (px). */
const GAP = 10
/** How much each step back shrinks a collapsed toast. */
const SHRINK = 0.06

const TONE_ICON: Partial<Record<ToastTone, IconName>> = {
  success: 'success',
  danger: 'danger',
  warning: 'warning',
  info: 'info',
  question: 'question',
}

interface View {
  record: ToastRecord
  readonly position: ToastPosition
  readonly element: HTMLLIElement
  countdown: Countdown | null
  leaving: boolean
}

/** One stack of toasts in one corner of the screen. */
interface Port {
  readonly position: ToastPosition
  readonly root: HTMLElement
  readonly list: HTMLOListElement
  focused: boolean
}

export interface ToastRuntime {
  show(title: Content, options?: ToastOptions): ToastHandle
  update(id: string, patch: ToastOptions & { title?: Content }): void
  /** Dismiss one toast, or all of them when no id is given. */
  dismiss(id?: string): void
}

const NOOP: ToastRuntime = {
  show: (_title, options) => ({ id: options?.id ?? '', update() {}, dismiss() {} }),
  update() {},
  dismiss() {},
}

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag)
  node.className = className
  return node
}

const hasContent = (content: Content | undefined): boolean =>
  content !== undefined && content !== null && content !== ''

/** Top positions grow downwards (+1), bottom positions grow upwards (-1). */
const direction = (position: ToastPosition): 1 | -1 => (position.startsWith('top') ? 1 : -1)

export function toastRuntime(scope: Scope): ToastRuntime {
  if (!hasDOM()) return NOOP
  scope.toasts ??= createRuntime(scope)
  return scope.toasts as ToastRuntime
}

function createRuntime(scope: Scope): ToastRuntime {
  let state: ToastState<ToastRecord> = EMPTY
  let nextId = 0
  const views = new Map<string, View>()
  const ports = new Map<ToastPosition, Port>()

  const settings = () => ({
    position: 'bottom-end' as ToastPosition,
    max: 3,
    duration: 4000,
    ...scope.config.toast,
  })
  const durationOf = (record: ToastRecord): number =>
    record.duration ?? (record.tone === 'loading' ? Number.POSITIVE_INFINITY : settings().duration)

  /** The views of one port, front (newest) first, ignoring ones on their way out. */
  const stackOf = (port: Port): View[] =>
    state.active
      .map((record) => views.get(record.id))
      .filter((view): view is View => !!view && view.position === port.position && !view.leaving)
      .reverse()

  // ---------------------------------------------------------------- rendering

  const render = (view: View): void => {
    const { record, element } = view
    const tone = record.tone ?? 'neutral'
    const card = hasContent(record.description) || !!record.action
    element.className = record.class ? `la-toast ${record.class}` : 'la-toast'
    element.dataset.laTone = tone
    element.dataset.laShape = card ? 'card' : 'pill'
    // Errors interrupt; everything else waits for the screen reader to finish.
    element.setAttribute('role', tone === 'danger' ? 'alert' : 'status')
    element.setAttribute('aria-atomic', 'true')
    element.tabIndex = 0

    const children: HTMLElement[] = []
    const toneIcon = TONE_ICON[tone]
    if (record.icon !== false && (record.icon !== undefined || toneIcon || tone === 'loading')) {
      const icon = el('div', 'la-toast-icon')
      icon.setAttribute('aria-hidden', 'true')
      if (record.icon !== undefined) {
        icon.dataset.laCustom = ''
        setContent(icon, record.icon)
      } else if (toneIcon) {
        icon.append(createIcon(toneIcon))
      } else {
        icon.append(el('span', 'la-toast-spinner'))
      }
      children.push(icon)
    }

    const text = el('div', 'la-toast-text')
    const title = el('div', 'la-toast-title')
    setContent(title, record.title)
    text.append(title)
    if (hasContent(record.description)) {
      const description = el('div', 'la-toast-description')
      setContent(description, record.description)
      text.append(description)
    }
    children.push(text)

    if (record.action) {
      const action = el('button', 'la-toast-action')
      action.type = 'button'
      action.dataset.laToast = 'action'
      action.textContent = record.action.label
      children.push(action)
    }
    if (record.closeButton) {
      const close = el('button', 'la-toast-close')
      close.type = 'button'
      close.dataset.laToast = 'close'
      close.setAttribute('aria-label', messages(scope).close)
      close.append(createIcon('close'))
      children.push(close)
    }
    releaseContent(element)
    element.replaceChildren(...children)
  }

  // ------------------------------------------------------------------ layout

  /** Position every toast of a port: a tight, receding stack, or a spread-out list when expanded. */
  const layout = (port: Port): void => {
    const stack = stackOf(port)
    // Read the real hover state rather than counting enter/leave events: browsers only send
    // pointerleave when the pointer moves, so a stack that empties under a resting pointer
    // would otherwise stay "hovered" and keep pausing every toast that comes after.
    const expanded = port.focused || port.list.matches(':hover')
    const sign = direction(port.position)

    // Collapsed toasts are clamped to the front one's size; lift that to read natural sizes.
    port.root.setAttribute('data-la-measuring', '')
    const heights = stack.map((view) => view.element.offsetHeight)
    const frontWidth = stack[0]?.element.offsetWidth ?? 0
    port.root.removeAttribute('data-la-measuring')

    let offset = 0
    stack.forEach((view, index) => {
      const { style } = view.element
      const y = expanded ? sign * offset : sign * index * PEEK
      style.setProperty('--la-y', `${y}px`)
      style.setProperty('--la-s', String(expanded ? 1 : Math.max(0, 1 - index * SHRINK)))
      style.zIndex = String(stack.length - index)
      view.element.toggleAttribute('data-la-front', index === 0)
      offset += (heights[index] ?? 0) + GAP
    })

    const front = heights[0] ?? 0
    const total = expanded ? Math.max(0, offset - GAP) : front + (stack.length - 1) * PEEK
    port.list.style.setProperty('--la-front-h', `${front}px`)
    port.list.style.setProperty('--la-front-w', `${frontWidth}px`)
    port.list.style.blockSize = `${stack.length > 0 ? total : 0}px`
    port.root.toggleAttribute('data-la-expanded', expanded)

    // Nobody should lose a toast they are reading (or cannot see).
    const paused = expanded || document.hidden
    for (const view of stack) {
      if (paused) view.countdown?.pause()
      else view.countdown?.resume()
    }
  }

  // ------------------------------------------------------------------- ports

  /**
   * Keep a port interactive. A modal dialog makes everything outside it inert,
   * top-layer popovers included, so the port moves into the topmost open modal
   * and back out when that closes.
   */
  const place = (port: Port): void => {
    const modals = document.querySelectorAll<HTMLElement>(
      'dialog:modal:not([data-la-state="closing"])',
    )
    const home = modals[modals.length - 1] ?? mountTarget(scope)
    if (port.root.parentNode !== home) home.append(port.root)
    // Moving an element takes it out of the top layer, so show it (again) after any move.
    if (!port.root.matches(':popover-open')) port.root.showPopover()
  }

  const openPort = (position: ToastPosition): Port => {
    const existing = ports.get(position)
    if (existing) return existing

    const root = el('section', 'la-toaster')
    root.setAttribute('popover', 'manual')
    root.setAttribute('aria-label', messages(scope).notifications)
    root.tabIndex = -1
    root.dataset.laPosition = position
    root.dataset.laTheme = scope.config.theme ?? 'auto'
    root.dataset.laSkin = scope.config.skin ?? 'solid'
    const list = el('ol', 'la-toasts')
    root.append(list)
    const port: Port = { position, root, list, focused: false }

    for (const type of ['pointerenter', 'pointerleave']) {
      list.addEventListener(type, () => layout(port))
    }
    root.addEventListener('focusin', () => {
      port.focused = true
      layout(port)
    })
    root.addEventListener('focusout', (event) => {
      if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return
      port.focused = false
      layout(port)
    })
    root.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !(event.target instanceof Element)) return
      const id = event.target.closest<HTMLElement>('.la-toast')?.dataset.laId
      if (!id) return
      // Handled here: do not let it also close a dialog the toast sits in.
      event.preventDefault()
      event.stopPropagation()
      void dismissView(id, 'close')
    })

    ports.set(position, port)
    return port
  }

  // ---------------------------------------------------------------- lifecycle

  const mount = (record: ToastRecord): View => {
    const position = record.position ?? settings().position
    const port = openPort(position)
    const element = el('li', 'la-toast')
    element.dataset.laId = record.id
    const view: View = { record, position, element, countdown: null, leaving: false }
    views.set(record.id, view)
    render(view)
    port.list.append(element)
    arm(view)
    bindInteractions(view, port)
    return view
  }

  const arm = (view: View): void => {
    view.countdown?.clear()
    const duration = durationOf(view.record)
    view.countdown = Number.isFinite(duration)
      ? new Countdown(duration, () => void dismissView(view.record.id, 'timer'))
      : null
  }

  const animateIn = (view: View): void => {
    const { element } = view
    if (!prefersReducedMotion()) {
      const from = `translateY(${-direction(view.position) * 100}%) scale(0.6)`
      element.animate({ transform: [from, 'none'] }, readSpring(element, 'snappy'))
    }
    element.animate({ opacity: [0, 1] }, { duration: 160, easing: 'ease-out' })
  }

  const dismissView = async (
    id: string,
    reason: ToastDismissReason,
    fling: -1 | 0 | 1 = 0,
  ): Promise<void> => {
    const view = views.get(id)
    if (!view) {
      // Still waiting in the queue: nothing on screen to animate.
      state = removeToast(state, id, settings().max)
      return
    }
    if (view.leaving) return
    view.leaving = true
    view.countdown?.clear()
    view.element.setAttribute('data-la-leaving', '')
    const port = ports.get(view.position)
    if (port) layout(port)

    const keyframe: PropertyIndexedKeyframes = { opacity: 0 }
    if (!prefersReducedMotion()) {
      keyframe.transform = fling
        ? `translateX(${fling * 120}%)`
        : `translateY(${-direction(view.position) * 40}%) scale(0.85)`
    }
    const exit = view.element.animate(keyframe, {
      duration: 190,
      easing: 'cubic-bezier(0.4, 0, 0.9, 0.4)',
      fill: 'forwards',
    })
    await Promise.allSettled([exit.finished])

    view.element.remove()
    releaseContent(view.element)
    views.delete(id)
    state = removeToast(state, id, settings().max)
    if (port && !port.root.contains(document.activeElement)) port.focused = false
    view.record.onDismiss?.(reason)
    sync()
  }

  const bindInteractions = (view: View, port: Port): void => {
    const { element } = view

    element.addEventListener('click', (event) => {
      if (!(event.target instanceof Element)) return
      const kind = event.target.closest<HTMLElement>('[data-la-toast]')?.dataset.laToast
      if (kind === 'close') void dismissView(view.record.id, 'close')
      else if (kind === 'action' && view.record.action?.onClick(event) !== false) {
        void dismissView(view.record.id, 'action')
      }
    })

    // Swipe sideways to dismiss. The offset is a CSS variable so it composes with stack layout.
    let startX = 0
    let lastX = 0
    let lastTime = 0
    let velocity = 0
    let dragging = false

    const release = (dismissable: boolean): void => {
      if (!dragging) return
      dragging = false
      const distance = lastX - startX
      const fling = dismissable ? swipeOutcome(distance, velocity) : 0
      element.removeAttribute('data-la-swiping')
      if (fling !== 0) {
        void dismissView(view.record.id, 'swipe', fling)
      } else {
        element.style.removeProperty('--la-swipe')
        layout(port)
      }
    }

    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || view.record.dismissible === false || view.leaving) return
      if (event.target instanceof Element && event.target.closest('button, a, input')) return
      dragging = true
      startX = lastX = event.clientX
      lastTime = event.timeStamp
      velocity = 0
      try {
        element.setPointerCapture(event.pointerId)
      } catch {
        // Synthetic pointers cannot be captured; the gesture still works within the element.
      }
    })
    element.addEventListener('pointermove', (event) => {
      if (!dragging) return
      const elapsed = event.timeStamp - lastTime
      if (elapsed > 0) velocity = (event.clientX - lastX) / elapsed
      lastX = event.clientX
      lastTime = event.timeStamp
      element.setAttribute('data-la-swiping', '')
      element.style.setProperty('--la-swipe', `${lastX - startX}px`)
    })
    element.addEventListener('pointerup', () => release(true))
    element.addEventListener('pointercancel', () => release(false))
  }

  /** Bring the DOM in line with `state`. */
  const sync = (): void => {
    adoptStyles(scope, 'tokens', BASE_CSS)
    adoptStyles(scope, 'toast', toastCss)

    const entering: View[] = []
    const morphs: (() => void)[] = []
    for (const record of state.active) {
      const view = views.get(record.id)
      if (!view) {
        entering.push(mount(record))
      } else if (view.record !== record && !view.leaving) {
        const before = { width: view.element.offsetWidth, height: view.element.offsetHeight }
        view.record = record
        render(view)
        arm(view)
        morphs.push(() => morph(view, before))
      }
    }

    for (const port of [...ports.values()]) {
      const used = [...views.values()].some((view) => view.position === port.position)
      if (!used) {
        port.root.remove()
        ports.delete(port.position)
        continue
      }
      place(port)
      layout(port)
    }
    // Animations start only after layout has read the final sizes.
    for (const view of entering) animateIn(view)
    for (const run of morphs) run()
    watch(views.size > 0)
  }

  /** Spring a toast from its old size to its new one (pill to card, loading to done…). */
  const morph = (view: View, before: { width: number; height: number }): void => {
    const { element } = view
    if (prefersReducedMotion() || element.matches(':not([data-la-front])')) return
    const after = { width: element.offsetWidth, height: element.offsetHeight }
    if (after.width === before.width && after.height === before.height) return
    element.animate(
      {
        inlineSize: [`${before.width}px`, `${after.width}px`],
        blockSize: [`${before.height}px`, `${after.height}px`],
      },
      readSpring(element, 'snappy'),
    )
  }

  // ------------------------------------------------------ document listeners

  const onVisibility = (): void => {
    for (const port of ports.values()) layout(port)
  }
  const onHotkey = (event: KeyboardEvent): void => {
    // Alt+T jumps to the newest toast, so keyboard users can reach its action.
    if (!event.altKey || event.code !== 'KeyT') return
    const port = ports.values().next().value
    const front = port ? stackOf(port)[0] : undefined
    if (!front) return
    event.preventDefault()
    front.element.focus()
  }
  const rehome = (): void => {
    for (const port of ports.values()) {
      place(port)
      layout(port)
    }
  }
  let watching = false
  const watch = (on: boolean): void => {
    if (on === watching) return
    watching = on
    const method = on ? 'addEventListener' : 'removeEventListener'
    document[method]('visibilitychange', onVisibility)
    document[method]('keydown', onHotkey as EventListener)
    if (on) scope.watchers.add(rehome)
    else scope.watchers.delete(rehome)
  }

  // --------------------------------------------------------------------- API

  const runtime: ToastRuntime = {
    show(title, options = {}) {
      const id = options.id ?? `la-toast-${++nextId}`
      state = addToast(state, { ...options, id, title }, settings().max)
      sync()
      return {
        id,
        update: (patch) => runtime.update(id, patch),
        dismiss: () => runtime.dismiss(id),
      }
    },
    update(id, patch) {
      state = updateToast(state, id, patch)
      sync()
    },
    dismiss(id) {
      if (id !== undefined) {
        void dismissView(id, 'api')
        return
      }
      state = { active: state.active, queued: [] }
      for (const view of [...views.values()]) void dismissView(view.record.id, 'api')
    },
  }
  return runtime
}
