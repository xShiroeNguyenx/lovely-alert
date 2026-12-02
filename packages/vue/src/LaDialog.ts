import type {
  ActionInput,
  Content,
  DialogHandle,
  DialogOptions,
  DialogResult,
  Dismissible,
  RenderContent,
  Theme,
  Tone,
} from 'lovely-alert'
import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  type PropType,
  type SlotsType,
  shallowRef,
  Teleport,
  type VNode,
  watch,
} from 'vue'
import { createHost, hostContent } from './host'
import { useBase } from './plugin'

type SlotKey = 'eyebrow' | 'title' | 'description' | 'icon' | 'body'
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

const content = [String, Number, Object, Function] as PropType<Content>
// `default: undefined` keeps Vue from turning an absent boolean-ish prop into `false`.
const action = { type: [String, Object, Boolean] as PropType<ActionInput>, default: undefined }

/** Options passed straight through to `dialog()`. */
const passthrough = [
  'tone',
  'confirm',
  'deny',
  'cancel',
  'closeButton',
  'dismissible',
  'role',
  'from',
  'presentation',
  'stacking',
  'timer',
  'theme',
  'skin',
  'width',
  'onConfirm',
  'onDeny',
] as const

interface Opened {
  handle: DialogHandle
  /** Closed because `open` became `false`, not by the user. */
  byProp: boolean
}

/**
 * A dialog driven by `v-model:open`. The default slot is the body; `title`, `description`,
 * `eyebrow` and `icon` slots override the props of the same name. Slots are teleported into
 * the dialog, so they keep provide/inject and their state across option changes.
 */
export const LaDialog = defineComponent({
  name: 'LaDialog',
  props: {
    open: { type: Boolean, default: false },
    eyebrow: content,
    title: content,
    description: content,
    /** `true` (or leaving it out) shows the tone's icon, `false` hides it. */
    icon: {
      type: [String, Number, Object, Function, Boolean] as PropType<Content | boolean>,
      default: undefined,
    },
    tone: String as PropType<Tone>,
    confirm: action,
    deny: action,
    cancel: action,
    closeButton: { type: Boolean, default: undefined },
    dismissible: { type: [Boolean, Object] as PropType<boolean | Dismissible>, default: undefined },
    role: String as PropType<'dialog' | 'alertdialog'>,
    from: { type: null as unknown as PropType<DialogOptions['from']>, default: undefined },
    presentation: String as PropType<DialogOptions['presentation']>,
    stacking: String as PropType<DialogOptions['stacking']>,
    timer: Number,
    theme: String as PropType<Theme>,
    skin: String,
    width: String,
    /** Extra class names for the `<dialog>` element (`class` itself goes nowhere: no root). */
    dialogClass: String,
    /** Runs on the confirm action; return `false` to keep the dialog open. See `DialogOptions`. */
    onConfirm: Function as PropType<DialogOptions['onConfirm']>,
    onDeny: Function as PropType<DialogOptions['onDeny']>,
  },
  emits: {
    'update:open': (_open: boolean) => true,
    /** The outcome, once the dialog is gone. */
    result: (_result: DialogResult) => true,
    /** The dialog is in the top layer. */
    opened: (_element: HTMLDialogElement) => true,
  },
  slots: Object as SlotsType<{
    default?: () => VNode[]
    title?: () => VNode[]
    description?: () => VNode[]
    eyebrow?: () => VNode[]
    icon?: () => VNode[]
  }>,
  setup(props, { emit, slots }) {
    const base = useBase()
    const hosts = createHosts()
    const active = shallowRef(false)
    // The dialog closed itself while `open` is still true: wait for `open` to go false first.
    const settled = shallowRef(false)
    let opened: Opened | null = null
    let applied: Record<string, unknown> | null = null
    let mounted = false

    const slotOf = (key: SlotKey) => slots[key === 'body' ? 'default' : key]

    const options = (): Record<string, unknown> => {
      const out: Record<string, unknown> = {}
      for (const key of passthrough) {
        const value = props[key]
        if (value === undefined) continue
        // Through a wrapper, so a new function does not count as a change.
        if (key === 'onConfirm') out[key] = () => props.onConfirm?.()
        else if (key === 'onDeny') out[key] = () => props.onDeny?.()
        else out[key] = value
      }
      if (props.dialogClass) out.class = props.dialogClass
      for (const key of SLOTS) {
        const value =
          slotOf(key) && hosts ? hosts[key].content : key === 'body' ? undefined : props[key]
        if (value !== undefined && value !== null && value !== '') out[key] = value
      }
      out.onOpen = (element: HTMLDialogElement) => emit('opened', element)
      return out
    }

    const sync = (): void => {
      if (!hosts || !mounted) return
      const current = opened
      if (props.open && !current && !settled.value) {
        const next = options()
        const handle = base.dialog(next as DialogOptions)
        const entry: Opened = { handle, byProp: false }
        opened = entry
        applied = next
        active.value = true
        void handle.result.then((result) => {
          if (opened === entry) opened = null
          active.value = false
          const stillOpen = props.open && !entry.byProp
          if (stillOpen) settled.value = true
          emit('result', result)
          if (stillOpen) emit('update:open', false)
        })
      } else if (!props.open && current) {
        current.byProp = true
        current.handle.dismiss('api')
      } else if (props.open && current && !current.byProp && applied) {
        const next = options()
        if (!sameOptions(applied, next)) {
          applied = next
          current.handle.update(next as Partial<DialogOptions>)
        }
      }
      if (!props.open && settled.value) settled.value = false
    }

    // Props drive the dialog; slots can change without any prop changing, hence `onUpdated`.
    watch(() => ({ ...props }), sync, { flush: 'post' })
    onUpdated(sync)
    onMounted(() => {
      mounted = true
      sync()
    })
    onBeforeUnmount(() => {
      mounted = false
      opened?.handle.dismiss('api')
    })

    return () => {
      if (!hosts || !(active.value || (props.open && !settled.value))) return null
      const teleports: VNode[] = []
      for (const key of SLOTS) {
        const slot = slotOf(key)
        if (slot) teleports.push(h(Teleport, { to: hosts[key].host }, slot()))
      }
      return teleports
    }
  },
})
