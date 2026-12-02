import { en, type Messages } from './i18n'

export type Theme = 'auto' | 'light' | 'dark' | 'inherit'

export interface LovelyConfig {
  /** Where overlays are mounted. Defaults to `document.body`. */
  target?: HTMLElement | (() => HTMLElement)
  /** Strings for built-in labels. Missing keys fall back to English. */
  locale?: Partial<Messages>
  /**
   * `auto` follows the OS, `light`/`dark` force a scheme, `inherit` uses the
   * page's own `color-scheme`. Default: `auto`.
   */
  theme?: Theme
  /** Visual skin name, exposed as `data-la-skin`. Default: `solid`. */
  skin?: string
  /** Set to `false` if you load `lovely-alert/styles.css` yourself. Default: `true`. */
  injectStyles?: boolean
  /** Stop the page behind a modal from scrolling. Default: `true`. */
  scrollLock?: boolean
  /** Defaults for toasts. */
  toast?: ToastConfig
}

export type ToastPosition =
  | 'top-start'
  | 'top-center'
  | 'top-end'
  | 'bottom-start'
  | 'bottom-center'
  | 'bottom-end'

export interface ToastConfig {
  /** Corner the stack lives in (`start`/`end` follow the text direction). Default: `bottom-end`. */
  position?: ToastPosition
  /** Toasts shown at once; the rest wait their turn. Default: `3`. */
  max?: number
  /** Milliseconds before a toast leaves on its own. Default: `4000`. */
  duration?: number
}

/** Something that is currently open and can be asked to go away. */
export interface OpenOverlay {
  readonly element: HTMLElement
  readonly result: Promise<unknown>
  dismiss(reason?: 'replaced'): void
}

/** An isolated LovelyAlert instance: its own config and its own stack of open dialogs. */
export interface Scope {
  config: LovelyConfig
  readonly dialogs: OpenOverlay[]
  /** Tail of the `stacking: 'queue'` chain. */
  queue?: Promise<unknown>
  /** Called whenever the stack of modal dialogs changes (toasts re-home themselves). */
  readonly watchers: Set<() => void>
  /** The toast runtime, created on first use. */
  toasts?: unknown
}

export function createScope(config: LovelyConfig = {}): Scope {
  return { config: { ...config }, dialogs: [], watchers: new Set() }
}

let shared: Scope | undefined

/** The scope behind the top-level `alert()`, `confirm()`, `dialog()`… functions. */
export function defaultScope(): Scope {
  shared ??= createScope()
  return shared
}

/** Change settings of the default scope. Applies to overlays opened afterwards. */
export function configure(config: LovelyConfig): void {
  const scope = defaultScope()
  scope.config = {
    ...scope.config,
    ...config,
    locale: { ...scope.config.locale, ...config.locale },
    toast: { ...scope.config.toast, ...config.toast },
  }
}

export function messages(scope: Scope): Messages {
  return { ...en, ...scope.config.locale }
}

export function mountTarget(scope: Scope): HTMLElement {
  const { target } = scope.config
  return (typeof target === 'function' ? target() : target) ?? document.body
}

export const hasDOM = (): boolean =>
  typeof document !== 'undefined' && typeof HTMLDialogElement !== 'undefined'

const adopted = new WeakMap<Document, Set<string>>()

/** Add a stylesheet to the document once, as a constructable sheet (no `<style>` tag, CSP-friendly). */
/**
 * Cascade layer order is fixed by whichever stylesheet names a layer first. Every sheet we
 * add starts with the full order, so the order holds no matter which sheet lands first.
 */
export const LAYER_ORDER =
  '@layer lovely-alert.tokens, lovely-alert.base, lovely-alert.parts, lovely-alert.skins;\n'

export function adoptStyles(scope: Scope, key: string, css: string): void {
  if (scope.config.injectStyles === false) return
  let keys = adopted.get(document)
  if (!keys) {
    keys = new Set()
    adopted.set(document, keys)
  }
  if (keys.has(key)) return
  keys.add(key)
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(LAYER_ORDER + css)
  document.adoptedStyleSheets.push(sheet)
}
