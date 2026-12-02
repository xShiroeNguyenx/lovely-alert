import type { RenderContent } from 'lovely-alert'
import { type Component, getAllContexts, mount, type Snippet, unmount } from 'svelte'
import { mountedContent } from './host.js'
import SnippetHost from './SnippetHost.svelte'

// biome-ignore lint/suspicious/noExplicitAny: component props are whatever the component takes.
type AnyProps = Record<string, any>

function mountInto<P extends AnyProps>(
  component: Component<P>,
  props: P,
  context: Map<unknown, unknown> | undefined,
): RenderContent {
  return mountedContent((host) => {
    const instance = mount(component, { target: host, props, context })
    return () => {
      void unmount(instance)
    }
  })
}

function helpers(context?: Map<unknown, unknown>) {
  return {
    /** Content that renders `fn(arg)` into the slot, and unmounts it when the slot goes. */
    snippet<A extends [] | [unknown]>(fn: Snippet<A>, ...args: A): RenderContent {
      return mountInto(SnippetHost, { snippet: fn as Snippet<[unknown]>, arg: args[0] }, context)
    },
    /** Content that mounts `component` with `props` into the slot, and unmounts it when the slot goes. */
    component<P extends AnyProps>(component: Component<P>, props: P = {} as P): RenderContent {
      return mountInto(component, props, context)
    },
  }
}

const plain = helpers()

/**
 * Use a snippet as content: `toast(snippet(saved, file))`, `confirm({ body: snippet(details) })`.
 * The snippet keeps reading the state it closes over, so it stays reactive.
 */
export const snippet = plain.snippet

/** Use a component as content: `toast(component(Saved, { file }))`. */
export const component = plain.component

/**
 * Call while a component initialises: returns `snippet` and `component` helpers whose content
 * sees that component's contexts (`getContext`), as if it were rendered inside it.
 */
export function bindContent(): ReturnType<typeof helpers> {
  return helpers(getAllContexts())
}
