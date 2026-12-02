import { configure, type Theme, type ToastConfig, type ToastPosition } from 'lovely-alert'
import { defineComponent, onMounted, type PropType, watch } from 'vue'

/**
 * Optional. Configures toasts of the default instance from a template; renders nothing.
 * Toasts work without it: their container is created on first use.
 */
export const Toaster = defineComponent({
  name: 'LaToaster',
  props: {
    position: String as PropType<ToastPosition>,
    max: Number,
    duration: Number,
    /** Colour scheme for overlays of the default instance. */
    theme: String as PropType<Theme>,
    /** Visual skin for overlays of the default instance. */
    skin: String,
  },
  setup(props) {
    const apply = (): void => {
      const toast: ToastConfig = {}
      if (props.position !== undefined) toast.position = props.position
      if (props.max !== undefined) toast.max = props.max
      if (props.duration !== undefined) toast.duration = props.duration
      configure({
        toast,
        ...(props.theme === undefined ? {} : { theme: props.theme }),
        ...(props.skin === undefined ? {} : { skin: props.skin }),
      })
    }
    // Client only: the server keeps one module instance for every request.
    onMounted(() => {
      apply()
      watch(() => ({ ...props }), apply)
    })
    return () => null
  },
})
