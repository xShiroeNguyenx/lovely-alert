import type { Lovely } from 'lovely-alert'
import {
  createContext,
  type ReactNode,
  type ReactPortal,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { PortalContext, type PortalRenderer } from './content'

interface Entry {
  key: number
  node: ReactNode
  host: HTMLElement
}

/** A tiny external store of the portals a provider renders. */
function createPortalStore(): PortalRenderer & {
  subscribe(listener: () => void): () => void
  snapshot(): readonly Entry[]
} {
  let entries: readonly Entry[] = []
  let nextKey = 0
  const listeners = new Set<() => void>()
  const emit = (): void => {
    for (const listener of listeners) listener()
  }
  return {
    render(node, host) {
      const entry = { key: nextKey++, node, host }
      entries = [...entries, entry]
      emit()
      return () => {
        entries = entries.filter((item) => item !== entry)
        emit()
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    snapshot: () => entries,
  }
}

const NO_ENTRIES: readonly Entry[] = []

export const InstanceContext = /* @__PURE__ */ createContext<Lovely | null>(null)

export interface LovelyProviderProps {
  children?: ReactNode
  /** Use an isolated instance from `createLovely()` for the hooks below this provider. */
  instance?: Lovely
}

/**
 * Optional. React content passed to the hooks (`useConfirm()`, `useToast()`…) below this
 * provider renders as portals from here, so it sees the context around the provider.
 * Without it, such content is rendered in a separate React root.
 */
export function LovelyProvider({ children, instance }: LovelyProviderProps): ReactNode {
  const [store] = useState(createPortalStore)
  const entries = useSyncExternalStore(store.subscribe, store.snapshot, () => NO_ENTRIES)
  const portals: ReactPortal[] = entries.map((entry) =>
    createPortal(entry.node, entry.host, String(entry.key)),
  )
  return (
    <InstanceContext.Provider value={instance ?? null}>
      <PortalContext.Provider value={store}>
        {children}
        {portals}
      </PortalContext.Provider>
    </InstanceContext.Provider>
  )
}

export const useInstance = (): Lovely | null => useContext(InstanceContext)
