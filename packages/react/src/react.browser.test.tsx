import { configure, dialog, toast } from 'lovely-alert'
import { createContext, type ReactNode, StrictMode, useContext, useEffect, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { cleanup, render } from 'vitest-browser-react'
import {
  Dialog,
  type DialogResult,
  LovelyProvider,
  type ReactLovely,
  Toaster,
  useConfirm,
  useLovely,
  usePrompt,
  useToast,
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
  await cleanup()
  await expect.poll(() => dialogs().length).toBe(0)
  // A pointer left resting on the toasts would pause them.
  await userEvent.hover(parking)
  toast.dismiss()
  await expect.poll(() => document.querySelectorAll('.la-toast').length).toBe(0)
})

const Theme = createContext('none')
const ShowTheme = (): ReactNode => <span data-testid="theme">{useContext(Theme)}</span>

/** Reports its own mount and unmount, to prove content gets cleaned up. */
function Tracked({ log }: { log: string[] }): ReactNode {
  useEffect(() => {
    log.push('mount')
    return () => {
      log.push('unmount')
    }
  }, [log])
  return <span data-testid="tracked">tracked</span>
}

function Counter(): ReactNode {
  const [count, setCount] = useState(0)
  return (
    <button type="button" data-testid="counter" onClick={() => setCount((value) => value + 1)}>
      {count}
    </button>
  )
}

/** Hands the hooks' functions to the test, which drives them directly. */
function Expose({ onReady }: { onReady: (lovely: ReactLovely) => void }): ReactNode {
  const lovely = useLovely()
  useEffect(() => {
    onReady(lovely)
  }, [lovely, onReady])
  return null
}

/** Render `<Expose>` (optionally wrapped) and return what its hooks gave back. */
async function exposed(
  wrap: (child: ReactNode) => ReactNode = (child) => child,
): Promise<{ lovely: ReactLovely; unmount: () => Promise<void> }> {
  let lovely: ReactLovely | undefined
  const screen = await render(wrap(<Expose onReady={(value) => (lovely = value)} />))
  await expect.poll(() => lovely).toBeDefined()
  return { lovely: lovely as ReactLovely, unmount: screen.unmount }
}

/** Records the identity of each hook's return value on every render. */
function Probe({ seen }: { seen: Set<unknown>; tick: number }): ReactNode {
  seen.add(useConfirm())
  seen.add(usePrompt())
  seen.add(useToast())
  return null
}

interface ControlledProps {
  onChange: (open: boolean) => void
  onResult: (result: DialogResult) => void
}

function Controlled({ onChange, onResult }: ControlledProps): ReactNode {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <output data-testid="state">{String(open)}</output>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          onChange(next)
          setOpen(next)
        }}
        onResult={onResult}
        title="Delete file?"
        description={<em>This cannot be undone.</em>}
      >
        <p data-testid="body">Body</p>
      </Dialog>
    </>
  )
}

describe('<Dialog>', () => {
  it('opens, closes on Escape, and reports it through onOpenChange and onResult', async () => {
    const changes: boolean[] = []
    const results: DialogResult[] = []
    const screen = await render(
      <Controlled
        onChange={(open) => changes.push(open)}
        onResult={(result) => results.push(result)}
      />,
    )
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

  it('resolves confirmed through onResult when the confirm action is taken', async () => {
    const onResult = vi.fn()
    const onOpenChange = vi.fn()
    await render(
      <Dialog open title="Save?" onResult={onResult} onOpenChange={onOpenChange} confirm="Save" />,
    )
    await expect.poll(() => dialogs().length).toBe(1)
    await settle(top())
    await userEvent.click(action('confirm'))
    await expect.poll(() => onResult.mock.calls.length).toBe(1)
    expect(onResult).toHaveBeenCalledWith({ status: 'confirmed', value: undefined })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('renders children with the context around <Dialog>', async () => {
    await render(
      <Theme.Provider value="dark">
        <Dialog open title="Context">
          <ShowTheme />
        </Dialog>
      </Theme.Provider>,
    )
    await expect.poll(() => top().querySelector('[data-testid="theme"]')?.textContent).toBe('dark')
  })

  it('unmounts its content once closed by the parent', async () => {
    const log: string[] = []
    const screen = await render(
      <Dialog open title="Tracked">
        <Tracked log={log} />
      </Dialog>,
    )
    await expect.poll(() => top().querySelector('[data-testid="tracked"]')).not.toBeNull()
    await screen.rerender(
      <Dialog open={false} title="Tracked">
        <Tracked log={log} />
      </Dialog>,
    )
    await expect.poll(() => dialogs().length).toBe(0)
    await expect.poll(() => log).toEqual(['mount', 'unmount'])
  })

  it('keeps body state when other options change', async () => {
    const view = (title: string): ReactNode => (
      <Dialog open title={title} tone="info">
        <Counter />
      </Dialog>
    )
    const screen = await render(view('First'))
    await expect.poll(() => dialogs().length).toBe(1)
    await settle(top())
    await screen.getByTestId('counter').click()
    await expect.element(screen.getByTestId('counter')).toHaveTextContent('1')
    await screen.rerender(view('Second'))
    await expect.poll(() => top().querySelector('.la-title')?.textContent).toBe('Second')
    expect(dialogs()).toHaveLength(1)
    await expect.element(screen.getByTestId('counter')).toHaveTextContent('1')
  })

  it('opens exactly one dialog under StrictMode', async () => {
    const onResult = vi.fn()
    await render(
      <StrictMode>
        <Dialog open title="Strict" onResult={onResult} />
      </StrictMode>,
    )
    await expect.poll(() => dialogs().length).toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(dialogs()).toHaveLength(1)
    expect(onResult).not.toHaveBeenCalled()
  })

  it('unmounting one <Dialog> leaves overlays opened elsewhere alone', async () => {
    const other = dialog({ title: 'Opened elsewhere' })
    const screen = await render(<Dialog open title="Mine" />)
    await expect.poll(() => dialogs().length).toBe(2)
    await screen.unmount()
    await expect.poll(() => dialogs().length).toBe(1)
    expect(top().querySelector('.la-title')?.textContent).toBe('Opened elsewhere')
    other.dismiss()
    await other.result
  })
})

describe('hooks', () => {
  it('useConfirm() renders React content with the provider context and resolves', async () => {
    const { lovely } = await exposed((child) => (
      <Theme.Provider value="from-provider">
        <LovelyProvider>{child}</LovelyProvider>
      </Theme.Provider>
    ))
    const answer = lovely.confirm(<ShowTheme />, 'Sure?')
    await expect
      .poll(() => top().querySelector('.la-title [data-testid="theme"]')?.textContent)
      .toBe('from-provider')
    await settle(top())
    await userEvent.click(action('confirm'))
    expect(await answer).toBe(true)
  })

  it('without a provider, React content renders in its own root and unmounts', async () => {
    const log: string[] = []
    const { lovely } = await exposed()
    const answer = lovely.confirm({ title: 'Title', body: <Tracked log={log} /> })
    await expect.poll(() => top().querySelector('[data-testid="tracked"]')).not.toBeNull()
    await settle(top())
    await userEvent.click(action('cancel'))
    expect(await answer).toBe(false)
    await expect.poll(() => log).toEqual(['mount', 'unmount'])
  })

  it('usePrompt() resolves with the typed value', async () => {
    const { lovely } = await exposed()
    const answer = lovely.prompt({ title: <b>Your name</b> })
    await expect.poll(() => top().querySelector('input')).not.toBeNull()
    await settle(top())
    await userEvent.type(top().querySelector('input') as HTMLInputElement, 'Ada')
    await userEvent.click(action('confirm'))
    expect(await answer).toBe('Ada')
  })

  it('hook functions are stable across renders', async () => {
    const seen = new Set<unknown>()
    const screen = await render(<Probe seen={seen} tick={0} />)
    await screen.rerender(<Probe seen={seen} tick={1} />)
    expect(seen.size).toBe(3)
  })

  it('unmounting a component dismisses only the dialogs it opened', async () => {
    const other = dialog({ title: 'Opened elsewhere' })
    const { lovely, unmount } = await exposed()
    const answer = lovely.confirm('Mine')
    await expect.poll(() => dialogs().length).toBe(2)
    await unmount()
    expect(await answer).toBe(false)
    await expect.poll(() => dialogs().length).toBe(1)
    expect(top().querySelector('.la-title')?.textContent).toBe('Opened elsewhere')
    other.dismiss()
    await other.result
  })

  it('useToast() shows React content and updates it in place', async () => {
    const log: string[] = []
    const { lovely } = await exposed((child) => <LovelyProvider>{child}</LovelyProvider>)
    const handle = lovely.toast.success(<Tracked log={log} />, { duration: Infinity })
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title [data-testid="tracked"]'))
      .not.toBeNull()
    handle.update({ title: <strong>Updated</strong> })
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title strong')?.textContent)
      .toBe('Updated')
    await expect.poll(() => log).toEqual(['mount', 'unmount'])
  })

  it('toast.promise() renders React messages', async () => {
    let finish: (value: string) => void = () => {}
    const { lovely } = await exposed()
    void lovely.toast.promise(new Promise<string>((resolve) => (finish = resolve)), {
      loading: <i>Saving</i>,
      success: (name) => <b>Saved {name}</b>,
      error: 'Failed',
    })
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title i')?.textContent)
      .toBe('Saving')
    finish('report')
    await expect
      .poll(() => toasts()[0]?.querySelector('.la-toast-title b')?.textContent)
      .toBe('Saved report')
  })
})

describe('<Toaster>', () => {
  it('configures where toasts of the default instance go', async () => {
    await render(<Toaster position="top-center" />)
    toast('Hello')
    await expect
      .poll(() => toasts()[0]?.closest<HTMLElement>('[data-la-position]')?.dataset.laPosition)
      .toBe('top-center')
    configure({ toast: { position: 'bottom-end' } })
  })
})
