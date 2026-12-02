/**
 * The toast list as plain data. `active` toasts are on screen (oldest first);
 * `queued` ones wait for a free slot. Every function is pure and returns a new state.
 */
export interface ToastState<T extends { id: string }> {
  readonly active: readonly T[]
  readonly queued: readonly T[]
}

export const EMPTY: ToastState<never> = { active: [], queued: [] }

const has = <T extends { id: string }>(list: readonly T[], id: string): boolean =>
  list.some((toast) => toast.id === id)

/** Move queued toasts into free slots, oldest first. */
function promote<T extends { id: string }>(state: ToastState<T>, max: number): ToastState<T> {
  const free = Math.max(0, max - state.active.length)
  if (free === 0 || state.queued.length === 0) return state
  return {
    active: [...state.active, ...state.queued.slice(0, free)],
    queued: state.queued.slice(free),
  }
}

/** Add a toast, or replace the one that already has its id (keeping its place). */
export function addToast<T extends { id: string }>(
  state: ToastState<T>,
  toast: T,
  max: number,
): ToastState<T> {
  if (has(state.active, toast.id) || has(state.queued, toast.id)) {
    const swap = (list: readonly T[]): T[] =>
      list.map((existing) => (existing.id === toast.id ? toast : existing))
    return { active: swap(state.active), queued: swap(state.queued) }
  }
  return promote({ active: state.active, queued: [...state.queued, toast] }, max)
}

/** Merge a patch into a toast wherever it is. Unknown ids leave the state untouched. */
export function updateToast<T extends { id: string }>(
  state: ToastState<T>,
  id: string,
  patch: Partial<Omit<T, 'id'>>,
): ToastState<T> {
  if (!has(state.active, id) && !has(state.queued, id)) return state
  const merge = (list: readonly T[]): T[] =>
    list.map((toast) => (toast.id === id ? { ...toast, ...patch } : toast))
  return { active: merge(state.active), queued: merge(state.queued) }
}

/** Remove a toast and let the next queued one take its slot. */
export function removeToast<T extends { id: string }>(
  state: ToastState<T>,
  id: string,
  max: number,
): ToastState<T> {
  if (!has(state.active, id) && !has(state.queued, id)) return state
  const without = (list: readonly T[]): T[] => list.filter((toast) => toast.id !== id)
  return promote({ active: without(state.active), queued: without(state.queued) }, max)
}
