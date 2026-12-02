// Small live demos on the home page. Every tile is a button; the dialog it opens grows out of it.
import { steps, useAlert, useDialog, usePrompt, useToast } from '@lovely-alert/react'
import { otp } from 'lovely-alert/inputs'
import type { MouseEvent, ReactNode } from 'react'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface Demo {
  code: string
  text: string
  run: (from: Event) => unknown
}

function Tile({ demo }: { demo: Demo }) {
  return (
    <button
      type="button"
      className="tile"
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        // Safari does not focus a button on click; focus returns to it when the dialog closes.
        event.currentTarget.focus()
        demo.run(event.nativeEvent)
      }}
    >
      <code>{demo.code}</code>
      <span>{demo.text}</span>
    </button>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="demo-group">
      <h3 className="eyebrow">{title}</h3>
      <div className="grid">{children}</div>
    </div>
  )
}

export default function HomeDemos() {
  const alert = useAlert()
  const dialog = useDialog()
  const prompt = usePrompt()
  const toast = useToast()

  const dialogs: Demo[] = [
    {
      code: "presentation: 'sheet'",
      text: 'Slides up from the bottom edge. Drag it down.',
      run: (from) =>
        dialog({
          title: 'Share “Q3 roadmap”',
          description: 'Anyone with the link can view it.',
          presentation: 'sheet',
          confirm: 'Copy link',
          cancel: 'Cancel',
          from,
        }),
    },
    {
      code: 'handle.update()',
      text: 'Uploading turns into done, in place.',
      run: async (from) => {
        const handle = dialog({
          title: 'Uploading 3 files…',
          description: 'This only takes a moment.',
          tone: 'info',
          confirm: false,
          dismissible: false,
          from,
        })
        await wait(1400)
        handle.update({
          title: 'All files uploaded',
          description: 'They are in “Shared with me”.',
          tone: 'success',
          confirm: 'Done',
          dismissible: true,
        })
      },
    },
    {
      code: "stacking: 'stack'",
      text: 'A second dialog stacks on top; the first steps back.',
      run: async (from) => {
        const first = dialog({
          title: 'Workspace settings',
          description: 'Members, billing and danger zone.',
          confirm: 'Delete workspace…',
          cancel: 'Close',
          from,
          onConfirm: async () => {
            const sure = await dialog({
              title: 'Are you completely sure?',
              description: 'Every project in this workspace goes with it.',
              tone: 'danger',
              confirm: { label: 'Delete everything', variant: 'danger' },
              cancel: 'Go back',
            }).result
            return sure.status === 'confirmed' ? undefined : false
          },
        })
        await first.result
      },
    },
    {
      code: 'timer: 3000',
      text: 'Counts down, then dismisses itself.',
      run: (from) =>
        alert({
          title: 'Session refreshed',
          description: 'This closes on its own in three seconds.',
          tone: 'success',
          timer: 3000,
          confirm: false,
          from,
        }),
    },
    {
      code: "deny: 'Don’t save'",
      text: 'Three answers, and the result says which one.',
      run: async (from) => {
        const { result } = dialog({
          title: 'Save changes to “Q3 roadmap”?',
          description: 'Your edits will be lost if you don’t save them.',
          tone: 'warning',
          confirm: 'Save',
          deny: 'Don’t save',
          cancel: 'Cancel',
          from,
        })
        const outcome = await result
        toast(`Result: ${outcome.status}`)
      },
    },
    {
      code: 'prompt()',
      text: 'One value back, or null if dismissed.',
      run: async (from) => {
        const name = await prompt({
          title: 'Rename this board',
          value: 'Q3 roadmap',
          required: true,
          confirm: 'Rename',
          from,
        })
        if (name) toast.success(`Renamed to “${name}”`)
      },
    },
  ]

  const live: Demo[] = [
    {
      code: 'toast() × 4',
      text: 'A tidy stack. Hover it to spread it out.',
      run: () => {
        toast('Draft saved')
        toast.info('Two people are viewing this page')
        toast.success('Invite sent', { description: 'They get an email with a link to join.' })
        toast('Copied to clipboard')
      },
    },
    {
      code: 'toast.promise()',
      text: 'A spinner that turns into the result in place.',
      run: () =>
        toast.promise(
          wait(1600).then(() => 3),
          {
            loading: 'Uploading 3 files…',
            success: (count) => ({
              title: 'Upload complete',
              description: `${count} files added.`,
            }),
            error: 'Upload failed',
          },
        ),
    },
    {
      code: 'steps()',
      text: 'Next and Back morph one dialog through three steps.',
      run: async (from) => {
        const result = await steps(
          [
            {
              title: 'Create your account',
              description: 'Takes less than a minute.',
              fields: { email: { type: 'email', label: 'Work email', required: true } },
            },
            {
              title: 'About your team',
              fields: {
                team: { label: 'Team name', required: true },
                size: { type: 'select', label: 'Team size', options: ['1–5', '6–20', '21+'] },
              },
            },
            {
              title: 'Check your inbox',
              description: 'We sent a 6-digit code. Any 6 digits work here.',
              fields: { code: otp({ label: 'Verification code', autoSubmit: true }) },
            },
          ],
          { from, confirm: 'Create account' },
        )
        if (result) toast.success('Account created', { description: result[0].email })
      },
    },
  ]

  return (
    <div className="demos">
      <Group title="Dialogs">
        {dialogs.map((demo) => (
          <Tile key={demo.code} demo={demo} />
        ))}
      </Group>
      <Group title="Toasts and forms">
        {live.map((demo) => (
          <Tile key={demo.code} demo={demo} />
        ))}
      </Group>
    </div>
  )
}
