import { type Content, isMarkup } from 'lovely-alert'
import { createContext, isValidElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { mountedContent } from './host'

/** Anything the core accepts, or any React node. */
export type ReactContent = Content | ReactNode

/** Renders React nodes into hosts. `<LovelyProvider>` supplies one that keeps React context. */
export interface PortalRenderer {
  /** Render `node` into `host`; returns a function that unmounts it. */
  render(node: ReactNode, host: HTMLElement): () => void
}

export const PortalContext = /* @__PURE__ */ createContext<PortalRenderer | null>(null)

/** Without a provider: a separate React root per piece of content (no outer context). */
export const rootRenderer: PortalRenderer = {
  render(node, host) {
    const root = createRoot(host)
    root.render(node)
    // A cleanup can run while React is committing (an effect closing a dialog);
    // unmounting a root synchronously at that point is not allowed.
    return () => queueMicrotask(() => root.unmount())
  },
}

/** Values the core understands better than React would: pass them through untouched. */
function isCoreContent(value: unknown): value is Content {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'function') {
    return true
  }
  if (typeof Node !== 'undefined' && value instanceof Node) return true
  // `html()` / `trusted()` markup.
  return isMarkup(value)
}

/** Convert React content to core content. Empty nodes (null, booleans) become `undefined`. */
export function toContent(
  value: ReactContent,
  renderer: PortalRenderer = rootRenderer,
): Content | undefined {
  if (value === null || value === undefined || typeof value === 'boolean') return undefined
  if (isCoreContent(value)) return value
  return mountedContent((host) => renderer.render(value as ReactNode, host))
}

/** Option keys that hold content. */
export type ContentKey = 'eyebrow' | 'title' | 'description' | 'body' | 'icon' | 'label'

/** `T` with every content option widened to also accept React nodes. */
export type WithReactContent<T> = {
  [K in keyof T]: K extends ContentKey ? T[K] | ReactNode : T[K]
}

const CONTENT_KEYS: readonly ContentKey[] = [
  'eyebrow',
  'title',
  'description',
  'body',
  'icon',
  'label',
]

/**
 * Convert the content options of an options object; everything else is copied as is.
 * `T` is the core options type the result is for.
 */
export function toOptions<T extends object>(options: object, renderer?: PortalRenderer): T {
  const out: Record<string, unknown> = { ...(options as Record<string, unknown>) }
  for (const key of CONTENT_KEYS) {
    if (!(key in out)) continue
    const value = out[key]
    // `icon: true` / `icon: false` mean "tone icon" / "no icon", not React booleans.
    if (key === 'icon' && typeof value === 'boolean') continue
    out[key] = toContent(value as ReactContent, renderer)
  }
  return out as T
}

/** An options object, as opposed to content (a string, element, node, markup or function). */
export function isOptions(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !isValidElement(value) &&
    Object.getPrototypeOf(value) === Object.prototype &&
    !isMarkup(value)
  )
}
