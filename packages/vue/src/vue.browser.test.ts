import { configure, dialog, toast } from 'lovely-alert'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { cleanup, render } from 'vitest-browser-vue'
import {
  defineComponent,
  h,
  inject,
  onMounted,
  onUnmounted,
  type PropType,
  provide,
  ref,
} from 'vue'
import ControlledDialog from './fixtures/ControlledDialog.vue'
import UsesLa from './fixtures/UsesLa.vue'
import {
  type DialogResult,
  LaDialog,
  LovelyAlert,
  Toaster,
  useLovely,
  useToast,
  type VueLovely,
} from './index'

const dialogs = (): HTMLDialogElement[] => [
  ...document.querySelectorAll<HTMLDialogElement>('dialog.la-dialog'),
]
const top = (): HTMLDialogElement => {
  const element = dialogs().at(-1)
  if (!element) throw new Error('no dialog is open')
  return element
}
const action = (name: string): HTMLButtonElement => {
  const button = top().querySelector<HTMLButtonElement>(`[data-la-action="${name}"]`)
  if (!button) throw new Error(`no "${name}" button`)
  return button
}
const settle = async (element: Element): Promise<void> => {
  await Promise.allSettled(
    element.getAnimations({ subtree: true }).map((animation) => animation.finished),
  )
}
const toasts = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('.la-toast')].filter(
    (element) => !element.hasAttribute('data-la-leaving'),
  )

const parking = Object.assign(document.createElement('div'), { id: 'parking' })
parking.style.cssText = 'position:fixed;left:40%;top:40%;width:8px;height:8px'
document.body.append(parking)

afterEach(async () => {
  cleanup()
  await expect.poll(() => dialogs().length).toBe(0)
  // A pointer left resting on the toasts would pause them.
  await userEvent.hover(parking)
  toast.dismiss()
  await expect.poll(() => document.querySelectorAll('.la-toast').length).toBe(0)
})

const ShowTheme = defineComponent({
  setup() {
    const theme = inject('theme', 'none')
    return () => h('span', { 'data-testid': 'theme' }, theme)
  },
})

/** Reports its own mount and unmount, to prove content gets cleaned up. */
const Tracked = defineComponent({
  props: { log: { type: Array as PropType<string[]>, required: true } },
  setup(props) {
    onMounted(() => props.log.push('mount'))
    onUnmounted(() => props.log.push('unmount'))
    return () => h('span', { 'data-testid': 'tracked' }, 'tracked')
  },
})

const Counter = defineComponent({
  setup() {
    const count = ref(0)
    return () =>
      h('button', { type: 'button', 'data-testid': 'counter', onClick: () => count.value++ }, [
        String(count.value),
      ])
  },
})

/** Provides a value, then renders whatever it is given in its default slot. */
const Provide = defineComponent({
  props: { value: { type: String, required: true } },
  setup(props, { slots }) {
    provide('theme', props.value)
    return () => slots.default?.()
  },
})

/** Hands the composables' functions to the test, which drives them directly. */
const Expose = defineComponent({
  props: { onReady: { type: Function as PropType<(lovely: VueLovely) => void>, required: true } },
  setup(props) {
    props.onReady(useLovely())
    return () => null
  },
})

describe('<LaDialog>', () => {
  it('opens, closes on Escape, and reports it through v-model and result', async () => {
    const changes: boolean[] = []
    const results: DialogResult[] = []
    const screen = await render(ControlledDialog, {
      props: {
        onChange: (open: boolean) => changes.push(open),
        onDone: (result: DialogResult) => results.push(result),
      },
    })
    await screen.getByRole('button', { name: 'Open' }).click()
    await expect.poll(() => dialogs().length).toBe(1)
    expect(top().matches(':modal')).toBe(true)
    expect(top().querySelector('.la-title')?.textContent).toBe('Delete file?')
    expect(top().querySelector('.la-description em')?.textContent).toBe('This cannot be undone.')
    expect(top().querySelector('.la-body [data-testid="body"]')).not.toBeNull()

    await settle(top())
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => dialogs().length).toBe(0)
    expect(changes).toEqual([false])
    expect(results).toEqual([{ status: 'dismissed', reason: 'escape' }])
    await expect.element(screen.getByTestId('state')).toHaveTextContent('false')
  })

  it('emits a confirmed result when the confirm action is taken', async () => {
    const onResult = vi.fn()
    await render(LaDialog, { props: { open: true, title: 'Save?', confirm: 'Save', onResult } })
    await expect.poll(() => dialogs().length).toBe(1)
    await settle(top())
    await userEvent.click(action('confirm'))
    await expect.poll(() => onResult.mock.calls.length).toBe(1)
    expect(onResult).toHaveBeenCalledWith({ status: 'confirmed', value: undefined })
  })

  it('teleports slots with the provide/inject context around <LaDialog>', async () => {
    await render(Provide, {
      props: { value: 'dark' },
      slots: {
        default: () => h(LaDialog, { open: true, title: 'Context' }, () => [h(ShowTheme)]),
      },
    })
    await expect.poll(() => top().querySelector('[data-testid="theme"]')?.textContent).toBe('dark')
  })

  it('unmounts its content once closed by the parent', async () => {
    const log: string[] = []
    const screen = await render(LaDialog, {
      props: { open: true, title: 'Tracked' },
      slots: { default: () => h(Tracked, { log }) },
    })
    await expect.poll(() => top().querySelector('[data-testid="tracked"]')).not.toBeNull()
    await screen.rerender({ open: false })
    await expect.poll(() => dialogs().length).toBe(0)
    await expect.poll(() => log).toEqual(['mount', 'unmount'])
  })

  it('keeps slot state when other options change', async () => {
    const screen = await render(LaDialog, {
      props: { open: true, title: 'First', tone: 'info' },
      slots: { default: () => h(Counter) },
    })
    await expect.poll(() => dialogs().length).toBe(1)
    await settle(top())
    await screen.getByTestId('counter').click()
    await expect.element(screen.getByTestId('counter')).toHaveTextContent('1')
    await screen.rerender({ title: 'Second' })
    await expect.poll(() => top().querySelector('.la-title')?.textContent).toBe('Second')
    expect(dialogs()).toHaveLength(1)
    await expect.element(screen.getByTestId('counter')).toHaveTextContent('1')
  })

  it('unmounting one <LaDialog> leaves overlays opened elsewhere alone', async () => {
    const other = dialog({ title: 'Opened elsewhere' })
    const screen = await render(LaDialog, { props: { open: true, title: 'Mine' } })
    await expect.poll(() => dialogs().length).toBe(2)
    screen.unmount()
    await expect.poll(() => dialogs().length).toBe(1)
    expect(top().querySelector('.la-title')?.textContent).toBe('Opened elsewhere')
    other.dismiss()
    await other.result
  })
})

/** Render `<Expose>` and return what its composables gave back. */
async function exposed(
  global: Record<string, unknown> = {},
): Promise<{ lovely: VueLovely; unmount: () => void }> {
  let lovely: VueLovely | undefined
  const screen = await render(Expose, {
    props: { onReady: (value: VueLovely) => (lovely = value) },
    global,
  })
  if (!lovely) throw new Error('not ready')
  return { lovely, unmount: screen.unmount }
}

describe('composables', () => {
  it('confirm() renders VNodes with the app context and resolves', async () => {
    const { lovely } = await exposed({ provide: { theme: 'from-app' } })
    const answer = lovely.confirm(h(ShowTheme), 'Sure?')
    await expect
      .poll(() => top().querySelector('.la-title [data-testid="theme"]')?.textContent)
      .toBe('from-app')
    await settle(top())
    await userEvent.click(action('confirm'))
    expect(await answer).toBe(true)
  })

  it('unmounts VNode content when the dialog closes', async () => {
    const log: string[] = []
    const { lovely } = await exposed()
    const answer = lovely.confirm({ title: 'Title', body: h(Tracked, { log }) })
    await expect.poll(() => top().querySelector('[data-testid="tracked"]')).not.toBeNull()
    await settle(top())
    await userEvent.click(action('cancel'))
    expect(await answer).toBe(false)
    expect(log).toEqual(['mount', 'unmount'])
  })

  it('prompt() resolves with the typed value', async () => {
    const { lovely } = await exposed()
    const answer = lovely.prompt({ title: h('b', 'Your name') })
    await expect.poll(() => top().querySelector('input')).not.toBeNull()
    await settle(top())
    await userEvent.type(top().querySelector('input') as HTMLInputElement, 'Ada')
    await userEvent.click(action('confirm'))
    expect(await answer).toBe('Ada')
  })

  it('unmounting a component dismisses only the dialogs it opened', async () => {
    const other = dialog({ title: 'Opened elsewhere' })
    const { lovely, unmount } = await exposed()
    const answer = lovely.confirm('Mine')
    await expect.poll(() => dialogs().length).toBe(2)
    unmount()
    expect(await answer).toBe(false)
    await expect.poll(() => dialogs().length).toBe(1)
    expect(top().querySelector('.la-title')?.textContent).toBe('Opened elsewhere')
    other.dismiss()
    await other.result
  })

  it('toast shows VNodes and updates them in place', async () => {
    const log: string[] = []
    const { lovely } = await exposed()
    const handle = lovely.toast.success(h(Tracked, { log }), { duration: Infinity })
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title [data-testid="tracked"]'))
      .not.toBeNull()
    handle.update({ title: h('strong', 'Updated') })
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title strong')?.textContent)
      .toBe('Updated')
    expect(log).toEqual(['mount', 'unmount'])
  })

  it('useToast() works outside a component too', () => {
    expect(typeof useToast().success).toBe('function')
  })
})

describe('plugin', () => {
  it('exposes $la in templates and applies the config', async () => {
    const screen = await render(UsesLa, {
      global: { plugins: [[LovelyAlert, { toast: { position: 'top-start' } }]] },
    })
    await screen.getByRole('button', { name: 'Toast' }).click()
    await expect.poll(() => toasts()[0]?.textContent).toBe('From $la')
    expect(toasts()[0]?.closest<HTMLElement>('[data-la-position]')?.dataset.laPosition).toBe(
      'top-start',
    )
    configure({ toast: { position: 'bottom-end' } })
  })
})

describe('<Toaster>', () => {
  it('configures where toasts of the default instance go', async () => {
    await render(Toaster, { props: { position: 'top-center' } })
    toast('Hello')
    await expect
      .poll(() => toasts()[0]?.closest<HTMLElement>('[data-la-position]')?.dataset.laPosition)
      .toBe('top-center')
    configure({ toast: { position: 'bottom-end' } })
  })
})
