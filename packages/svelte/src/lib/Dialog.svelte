<script lang="ts">
import {
  type DialogHandle,
  type DialogOptions,
  type DialogResult,
  dialog,
  type Lovely,
} from 'lovely-alert'
import { getAllContexts, mount, onDestroy, type Snippet, unmount, untrack } from 'svelte'
import { createHost, hostContent } from './host.js'
import SnippetHost from './SnippetHost.svelte'

interface Props extends Omit<DialogOptions, 'body' | 'onClose'> {
  /** Whether the dialog is shown. Use `bind:open` to hear about it closing itself. */
  open?: boolean
  /** The dialog body. Rendered with the contexts around `<Dialog>`. */
  children?: Snippet
  /** Called with the outcome once the dialog is gone. */
  onresult?: (result: DialogResult) => void
  /** Open in an instance from `createLovely()` instead of the default one. */
  instance?: Lovely
}

let { open = $bindable(false), children, onresult, instance, ...options }: Props = $props()

const contexts = getAllContexts()
const host = typeof document === 'undefined' ? null : createHost()
const body = host ? hostContent(host) : undefined
let mounted: Record<string, unknown> | null = null
let opened: { handle: DialogHandle; byProp: boolean } | null = null
let applied: Record<string, unknown> | null = null
// Bumped when a dialog is gone, so the effect looks again (e.g. reopen after a quick toggle).
let generation = $state(0)

const isPlainObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype

/** Whether two option sets would render the same dialog (callbacks only count by presence). */
function sameOptions(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    const x = a[key]
    const y = b[key]
    if (Object.is(x, y)) continue
    if (typeof x === 'function' && typeof y === 'function') continue
    if (isPlainObject(x) && isPlainObject(y) && JSON.stringify(x) === JSON.stringify(y)) continue
    return false
  }
  return true
}

function build(): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const source = options as Record<string, unknown>
  for (const key of Object.keys(source)) {
    const value = source[key]
    if (value === undefined) continue
    // Callbacks go through the live props, so a new function does not count as a change.
    out[key] =
      typeof value === 'function' && key.startsWith('on')
        ? (...args: unknown[]) =>
            (source[key] as ((...args: unknown[]) => unknown) | undefined)?.(...args)
        : value
  }
  if (children && body) out.body = body
  return out
}

function mountBody(): void {
  if (!host || mounted || !children) return
  mounted = mount(SnippetHost, {
    target: host,
    // A getter, so a new `children` snippet reaches the mounted host.
    props: {
      get snippet() {
        return children as Snippet
      },
    },
    context: contexts,
  })
}

function unmountBody(): void {
  if (!mounted) return
  void unmount(mounted)
  mounted = null
}

function sync(isOpen: boolean, next: Record<string, unknown>): void {
  const current = opened
  if (isOpen && !current) {
    mountBody()
    const handle = (instance ?? { dialog }).dialog(next as DialogOptions)
    const entry = { handle, byProp: false }
    opened = entry
    applied = next
    void handle.result.then((result) => {
      if (opened === entry) opened = null
      unmountBody()
      // Closed by the user: tell a `bind:open` parent.
      if (!entry.byProp && open) open = false
      onresult?.(result)
      generation++
    })
  } else if (!isOpen && current) {
    current.byProp = true
    current.handle.dismiss('api')
  } else if (isOpen && current && !current.byProp && applied && !sameOptions(applied, next)) {
    applied = next
    current.handle.update(next as Partial<DialogOptions>)
  }
}

$effect(() => {
  const next = build()
  const isOpen = open
  void generation
  untrack(() => sync(isOpen, next))
})

onDestroy(() => {
  opened?.handle.dismiss('api')
})
</script>
