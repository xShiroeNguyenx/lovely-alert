import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react'

const noSubscribe = (): (() => void) => () => {}

/** `false` on the server and during hydration, `true` afterwards. */
export const useIsClient = (): boolean =>
  useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )

/** `useLayoutEffect` without React 18's warning when rendered on the server. */
export const useIsomorphicLayoutEffect: typeof useLayoutEffect =
  typeof document === 'undefined' ? useEffect : useLayoutEffect
