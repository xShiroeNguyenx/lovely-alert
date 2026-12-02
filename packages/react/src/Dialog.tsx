import {
  type Content,
  type DialogHandle,
  type DialogOptions,
  type DialogResult,
  dialog,
  type Lovely,
  type RenderContent,
} from 'lovely-alert'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createHost, hostContent } from './host'
import { useInstance } from './provider'
import { useIsClient, useIsomorphicLayoutEffect } from './utils'

type SlotKey = 'eyebrow' | 'title' | 'description' | 'icon' | 'body'

export interface DialogProps<T = unknown>
  extends Omit<DialogOptions<T>, SlotKey | 'onClose' | 'onConfirm' | 'onDeny' | 'onOpen'> {
  /** Whether the dialog is shown. */
  open: boolean
  /** Called with `false` when the dialog closes on its own (an action, Escape, the backdrop…). */
  onOpenChange?: (open: boolean) => void
  /** Called with the outcome once the dialog is gone. */
  onResult?: (result: DialogResult<T>) => void
  eyebrow?: ReactNode
  title?: ReactNode
  description?: ReactNode
  /** `true` (or leaving it out) shows the tone's icon, `false` hides it, a node replaces it. */
  icon?: ReactNode
  /** The dialog body. Rendered through a portal, so it sees the context around `<Dialog>`. */
  children?: ReactNode
  onConfirm?: DialogOptions<T>['onConfirm']
  onDeny?: DialogOptions<T>['onDeny']
  onOpen?: DialogOptions<T>['onOpen']
  /** Open in an instance from `createLovely()` instead of the provider's or the default one. */
  instance?: Lovely
}

const SLOTS: readonly SlotKey[] = ['eyebrow', 'title', 'description', 'icon', 'body']

type Hosts = Record<SlotKey, { host: HTMLElement; content: RenderContent }>

function createHosts(): Hosts | null {
  if (typeof document === 'undefined') return null
  const hosts = {} as Hosts
  for (const key of SLOTS) {
    const host = createHost()
    hosts[key] = { host, content: hostContent(host) }
  }
  return hosts
}

const isEmpty = (value: ReactNode): boolean =>
  value === null || value === undefined || value === false || value === true || value === ''

/** Text goes to the core as is; any other node renders through a portal into a host. */
const needsPortal = (value: ReactNode): boolean =>
  !isEmpty(value) && typeof value !== 'string' && typeof value !== 'number'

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

interface Opened<T> {
  handle: DialogHandle<T>
  /** Closed because `open` became `false`, not by the user. */
  byProp: boolean
}

/**
 * A controlled dialog. Content props and children render through portals into the dialog,
 * so they keep the React context around `<Dialog>` and their state across option changes.
 */
export function Dialog<T = unknown>(props: DialogProps<T>): ReactNode {
  const {
    open,
    onOpenChange: _onOpenChange,
    onResult: _onResult,
    instance: instanceProp,
    children,
    eyebrow,
    title,
    description,
    icon,
    onConfirm,
    onDeny,
    onOpen,
    ...rest
  } = props
  const contextInstance = useInstance()
  const lovely = instanceProp ?? contextInstance
  const client = useIsClient()
  const [hosts] = useState(createHosts)
  const [active, setActive] = useState(false)
  // The dialog closed itself while `open` is still true: wait for `open` to go false first.
  const [settled, setSettled] = useState(false)

  const latest = useRef(props)
  const opened = useRef<Opened<T> | null>(null)
  const applied = useRef<Record<string, unknown> | null>(null)
  const mounted = useRef(false)

  const nodes: Record<SlotKey, ReactNode> = { eyebrow, title, description, icon, body: children }
  const options: Record<string, unknown> = { ...rest }
  for (const key of SLOTS) {
    const value = nodes[key]
    let content: Content | boolean | undefined
    if (key === 'icon' && typeof value === 'boolean') content = value
    else if (isEmpty(value)) content = undefined
    else if (typeof value === 'string' || typeof value === 'number') content = value
    else content = hosts?.[key].content
    if (content !== undefined) options[key] = content
  }
  // Callbacks go through `latest`, so passing a new function does not count as a change.
  if (onConfirm) options.onConfirm = () => latest.current.onConfirm?.()
  if (onDeny) options.onDeny = () => latest.current.onDeny?.()
  if (onOpen) options.onOpen = (element: HTMLDialogElement) => latest.current.onOpen?.(element)

  useIsomorphicLayoutEffect(() => {
    latest.current = props
    if (!client) return
    const current = opened.current
    if (open && !current && !settled) {
      const handle = (lovely ?? { dialog }).dialog<T>(options as DialogOptions<T>)
      const entry: Opened<T> = { handle, byProp: false }
      opened.current = entry
      applied.current = options
      setActive(true)
      void handle.result.then((result) => {
        if (opened.current === entry) opened.current = null
        setActive(false)
        const stillOpen = latest.current.open && !entry.byProp
        if (stillOpen) setSettled(true)
        latest.current.onResult?.(result)
        if (stillOpen) latest.current.onOpenChange?.(false)
      })
    } else if (!open && current) {
      current.byProp = true
      current.handle.dismiss('api')
    } else if (open && current && !current.byProp && applied.current) {
      if (!sameOptions(applied.current, options)) {
        applied.current = options
        current.handle.update(options as Partial<DialogOptions<T>>)
      }
    }
    if (!open && settled) setSettled(false)
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      // StrictMode unmounts and remounts at once; only dismiss on a real unmount.
      queueMicrotask(() => {
        if (!mounted.current) opened.current?.handle.dismiss('api')
      })
    }
  }, [])

  if (!client || !hosts || !(active || (open && !settled))) return null
  return (
    <>
      {SLOTS.filter((key) => needsPortal(nodes[key])).map((key) =>
        createPortal(nodes[key], hosts[key].host, key),
      )}
    </>
  )
}
