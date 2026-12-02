import { configure, type Theme, type ToastConfig } from 'lovely-alert'
import { useIsomorphicLayoutEffect } from './utils'

export interface ToasterProps extends ToastConfig {
  /** Colour scheme for overlays of the default instance. */
  theme?: Theme
  /** Visual skin for overlays of the default instance. */
  skin?: string
}

/**
 * Optional. Configures toasts of the default instance from JSX; renders nothing.
 * Toasts work without it: their container is created on first use.
 */
export function Toaster({ position, max, duration, theme, skin }: ToasterProps): null {
  useIsomorphicLayoutEffect(() => {
    const toast: ToastConfig = {}
    if (position !== undefined) toast.position = position
    if (max !== undefined) toast.max = max
    if (duration !== undefined) toast.duration = duration
    configure({
      toast,
      ...(theme === undefined ? {} : { theme }),
      ...(skin === undefined ? {} : { skin }),
    })
  }, [position, max, duration, theme, skin])
  return null
}
