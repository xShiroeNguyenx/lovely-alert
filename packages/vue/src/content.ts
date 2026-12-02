import { type Content, isMarkup } from 'lovely-alert'
import { type AppContext, cloneVNode, Fragment, h, isVNode, render, type VNode } from 'vue'
import { mountedContent } from './host'

/** Anything the core accepts, or Vue VNodes (e.g. from `h()`). */
export type VueContent = Content | VNode | VNode[]

/**
 * Convert Vue content to core content. VNodes render into the slot with `render()`; passing
 * an app context gives them the app's components, directives and app-level `provide`.
 */
export function toContent(
  value: VueContent | null | undefined,
  appContext?: AppContext | null,
): Content | undefined {
  if (value === null || value === undefined) return undefined
  if (!isVNode(value) && !Array.isArray(value)) return value
  const source = value
  return mountedContent((host) => {
    // A VNode is single-use: mount a fresh copy every time.
    const vnode = Array.isArray(source)
      ? h(
          Fragment,
          null,
          source.map((child) => cloneVNode(child)),
        )
      : cloneVNode(source)
    if (appContext) vnode.appContext = appContext
    render(vnode, host)
    return () => render(null, host)
  })
}

/** Option keys that hold content. */
export type ContentKey = 'eyebrow' | 'title' | 'description' | 'body' | 'icon' | 'label'

/** `T` with every content option widened to also accept VNodes. */
export type WithVueContent<T> = {
  [K in keyof T]: K extends ContentKey ? T[K] | VNode | VNode[] : T[K]
}

const CONTENT_KEYS: readonly ContentKey[] = [
  'eyebrow',
  'title',
  'description',
  'body',
  'icon',
  'label',
]

/** Convert the content options of an options object. `T` is the core options type. */
export function toOptions<T extends object>(options: object, appContext?: AppContext | null): T {
  const out: Record<string, unknown> = { ...(options as Record<string, unknown>) }
  for (const key of CONTENT_KEYS) {
    if (!(key in out)) continue
    const value = out[key]
    if (typeof value === 'boolean') continue
    out[key] = toContent(value as VueContent, appContext)
  }
  return out as T
}

/** An options object, as opposed to content (text, a VNode, a node, markup or a function). */
export function isOptions(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !isVNode(value) &&
    Object.getPrototypeOf(value) === Object.prototype &&
    !isMarkup(value)
  )
}
