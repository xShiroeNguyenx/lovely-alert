import { type Content, releaseContent, setContent } from '../content'
import type { Messages } from '../i18n'
import { createIcon, type IconName } from '../icons'
import type { LovelyConfig } from '../scope'
import { resolveAction, resolveDismissible } from './dismiss'
import type { ActionOptions, DialogOptions, Tone } from './types'

export type ActionName = 'confirm' | 'deny' | 'cancel' | 'close'

export interface SurfaceParts {
  error: HTMLElement
  /** Visually hidden, polite: announces "Working…" while onConfirm runs. */
  status: HTMLElement
  buttons: Partial<Record<ActionName, HTMLButtonElement>>
}

let nextId = 0

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag)
  node.className = className
  return node
}

const TONE_ICON: Partial<Record<Tone, IconName>> = {
  success: 'success',
  danger: 'danger',
  warning: 'warning',
  info: 'info',
  question: 'question',
}

/** Create the `<dialog>` shell; `renderDialog` fills and re-fills it. */
export function createDialog(): { dialog: HTMLDialogElement; surface: HTMLFormElement } {
  const dialog = el('dialog', 'la-dialog')
  dialog.id = `la-dialog-${++nextId}`
  // A real form: Enter in a field submits it, which is how "confirm" is triggered.
  const surface = el('form', 'la-surface')
  surface.method = 'dialog'
  surface.noValidate = true
  dialog.append(surface)
  return { dialog, surface }
}

/** Sync the dialog's attributes and rebuild the surface from `options`. */
export function renderDialog(
  dialog: HTMLDialogElement,
  surface: HTMLFormElement,
  options: DialogOptions,
  config: LovelyConfig,
  text: Messages,
): SurfaceParts {
  const tone = options.tone ?? 'neutral'
  const role = options.role ?? 'dialog'
  const dismissible = resolveDismissible(options.dismissible, role)

  dialog.className = options.class ? `la-dialog ${options.class}` : 'la-dialog'
  if (role === 'alertdialog') dialog.setAttribute('role', role)
  else dialog.removeAttribute('role')
  dialog.dataset.laTone = tone
  dialog.dataset.laTheme = options.theme ?? config.theme ?? 'auto'
  dialog.dataset.laSkin = options.skin ?? config.skin ?? 'solid'
  dialog.dataset.laPresentation = options.presentation ?? 'auto'
  // Where supported, this also stops the browser's own "second Escape always closes" rule.
  dialog.setAttribute('closedby', dismissible.escape ? 'closerequest' : 'none')
  surface.style.setProperty('--la-width', options.width ?? null)

  const children: HTMLElement[] = []
  const buttons: SurfaceParts['buttons'] = {}

  // Only visible when presented as a bottom sheet: the handle you drag it down by.
  const grabber = el('div', 'la-grabber')
  grabber.setAttribute('aria-hidden', 'true')
  children.push(grabber)

  const iconContent = options.icon
  const toneIcon = TONE_ICON[tone]
  if (iconContent !== false && (toneIcon || (iconContent !== undefined && iconContent !== true))) {
    const icon = el('div', 'la-icon')
    if (iconContent === undefined || iconContent === true) {
      if (toneIcon) icon.append(createIcon(toneIcon))
    } else {
      icon.dataset.laCustom = ''
      setContent(icon, iconContent)
    }
    icon.setAttribute('aria-hidden', 'true')
    children.push(icon)
  }

  const content = el('div', 'la-content')
  const eyebrow = slot('la-eyebrow', options.eyebrow)
  if (eyebrow) content.append(eyebrow)
  // Not an <h2>: pages style bare heading elements, and unlayered page CSS would win over ours.
  const labelled = slot('la-title', options.title, `${dialog.id}-title`)
  labelled?.setAttribute('role', 'heading')
  labelled?.setAttribute('aria-level', '2')
  const described = slot('la-description', options.description, `${dialog.id}-desc`)
  if (labelled) content.append(labelled)
  if (described) content.append(described)
  setOrRemove(dialog, 'aria-labelledby', labelled?.id)
  setOrRemove(dialog, 'aria-describedby', described?.id)
  if (content.childElementCount > 0) children.push(content)

  const body = slot('la-body', options.body)
  if (body) children.push(body)

  const error = el('div', 'la-error')
  error.setAttribute('role', 'alert')
  error.hidden = true
  children.push(error)

  const status = el('div', 'la-status')
  status.setAttribute('role', 'status')
  children.push(status)

  const actions = el('div', 'la-actions')
  const specs: [ActionName, Required<ActionOptions> | null][] = [
    ['cancel', resolveAction(options.cancel, null, 'secondary')],
    ['deny', resolveAction(options.deny, null, 'secondary')],
    ['confirm', resolveAction(options.confirm, text.ok, tone === 'danger' ? 'danger' : 'primary')],
  ]
  for (const [name, spec] of specs) {
    if (!spec) continue
    const button = el('button', 'la-btn')
    // Only confirm submits the form; everything else must not, or Enter would trigger it.
    button.type = name === 'confirm' ? 'submit' : 'button'
    button.dataset.laAction = name
    button.dataset.laVariant = spec.variant
    button.textContent = spec.label
    buttons[name] = button
    actions.append(button)
  }
  if (actions.childElementCount > 0) children.push(actions)

  // Destructive prompts put initial focus on the safe choice. A field in the body that asks
  // for focus comes earlier in tree order, so it wins over these.
  const initial = (tone === 'danger' && buttons.cancel) || buttons.confirm || buttons.cancel
  if (initial) initial.autofocus = true

  if (options.closeButton) {
    const close = el('button', 'la-close')
    close.type = 'button'
    close.dataset.laAction = 'close'
    close.setAttribute('aria-label', text.close)
    close.append(createIcon('close'))
    buttons.close = close
    children.push(close)
  }

  if (options.timer !== undefined) {
    const bar = el('div', 'la-timer')
    bar.style.setProperty('--la-timer-ms', `${options.timer}ms`)
    children.push(bar)
  }

  // Fields without a label of their own are named by the dialog title (e.g. prompt()).
  for (const unlabelled of body?.querySelectorAll('[data-la-label-from-title]') ?? []) {
    if (labelled) unlabelled.setAttribute('aria-labelledby', labelled.id)
  }

  // The previous content (if any) is about to go: let its render functions clean up.
  releaseContent(surface)
  surface.replaceChildren(...children)
  return { error, status, buttons }
}

function slot(className: string, content: Content | undefined, id?: string): HTMLElement | null {
  if (content === undefined || content === null || content === '') return null
  const node = el('div', className)
  if (id) node.id = id
  setContent(node, content)
  return node
}

function setOrRemove(element: Element, name: string, value: string | undefined): void {
  if (value) element.setAttribute(name, value)
  else element.removeAttribute(name)
}
