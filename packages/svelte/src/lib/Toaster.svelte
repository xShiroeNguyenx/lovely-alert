<script lang="ts">
import { configure, type Theme, type ToastConfig, type ToastPosition } from 'lovely-alert'

interface Props {
  position?: ToastPosition
  max?: number
  duration?: number
  /** Colour scheme for overlays of the default instance. */
  theme?: Theme
  /** Visual skin for overlays of the default instance. */
  skin?: string
}

// Optional. Configures toasts of the default instance; renders nothing.
let { position, max, duration, theme, skin }: Props = $props()

// Effects only run in the browser, so the server's shared instance is left alone.
$effect.pre(() => {
  const toast: ToastConfig = {}
  if (position !== undefined) toast.position = position
  if (max !== undefined) toast.max = max
  if (duration !== undefined) toast.duration = duration
  configure({
    toast,
    ...(theme === undefined ? {} : { theme }),
    ...(skin === undefined ? {} : { skin }),
  })
})
</script>
