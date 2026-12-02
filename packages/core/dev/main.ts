import {
  alert,
  configure,
  confirm,
  dialog,
  form,
  html,
  prompt,
  steps,
  type Theme,
  type ToastPosition,
  type Tone,
  toast,
} from '../src/index'
import { otp, rating, tags } from '../src/inputs/index'

const log = document.querySelector<HTMLOutputElement>('#log')
const report = (value: unknown): void => {
  if (log) log.textContent = JSON.stringify(value)
}
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const demos: Record<string, (event: Event, button: HTMLElement) => unknown> = {
  prompt: async (from) =>
    report(
      await prompt({
        title: 'Rename this board',
        description: 'Everyone with access will see the new name.',
        value: 'Q3 roadmap',
        placeholder: 'Board name',
        required: true,
        confirm: 'Rename',
        from,
      }),
    ),
  form: async (from) =>
    report(
      await form({
        title: 'Invite a teammate',
        description: 'They get an email with a link to join.',
        icon: true,
        tone: 'info',
        confirm: 'Send invite',
        from,
        fields: {
          email: {
            type: 'email',
            label: 'Email',
            placeholder: 'name@company.com',
            required: true,
            // Pretend to ask the server; try "taken@example.com".
            validate: async (value) => {
              await wait(600)
              return value === 'taken@example.com'
                ? 'Already a member of this workspace.'
                : undefined
            },
          },
          role: {
            type: 'radio',
            label: 'Role',
            options: [
              { value: 'viewer', label: 'Viewer — can read and comment' },
              { value: 'editor', label: 'Editor — can change everything' },
            ],
            value: 'viewer',
          },
          notify: { type: 'switch', label: 'Send a welcome message' },
        },
      }),
    ),
  steps: async (from) =>
    report(
      await steps(
        [
          {
            title: 'Create your account',
            description: 'Takes less than a minute.',
            fields: {
              email: { type: 'email', label: 'Work email', required: true },
              password: {
                type: 'password',
                label: 'Password',
                hint: 'At least 8 characters.',
                required: true,
                minLength: 8,
              },
            },
          },
          {
            title: 'About your team',
            fields: {
              team: { label: 'Team name', required: true },
              size: {
                type: 'select',
                label: 'Team size',
                options: ['1–5', '6–20', '21+'],
                placeholder: 'Choose…',
                required: true,
              },
            },
          },
          {
            title: 'Check your inbox',
            description: 'We sent a 6-digit code. (Any 6 digits work here.)',
            fields: { code: otp({ label: 'Verification code', autoSubmit: true }) },
          },
        ],
        { from, confirm: 'Create account' },
      ),
    ),
  otp: async (from) =>
    report(
      await form({
        title: 'Two-step verification',
        description: 'Enter the code from your authenticator app.',
        confirm: 'Verify',
        from,
        fields: { code: otp({ autoSubmit: true }) },
      }),
    ),
  feedback: async (from) =>
    report(
      await form({
        title: 'How was your experience?',
        confirm: 'Send feedback',
        from,
        fields: {
          score: rating({ label: 'Rating', required: true }),
          topics: tags({
            label: 'Topics',
            hint: 'Press Enter or comma to add.',
            placeholder: 'speed, design…',
            value: ['design'],
          }),
          note: { type: 'textarea', label: 'Anything else?', rows: 3 },
        },
      }),
    ),
  sheetForm: async (from) =>
    report(
      await form({
        title: 'Add a card',
        description: 'Drag the handle down, or press Escape, to dismiss.',
        presentation: 'sheet',
        dismissible: true,
        confirm: 'Add card',
        from,
        fields: {
          name: { label: 'Name on card', autocomplete: 'cc-name', required: true },
          amount: {
            type: 'range',
            label: 'Monthly limit',
            min: 0,
            max: 5000,
            step: 100,
            value: 1500,
          },
        },
      }),
    ),
  alert: async (from) => {
    await alert({ title: 'Changes saved', description: 'Your profile is up to date.', from })
    report('alert closed')
  },
  confirm: async (from) =>
    report(
      await confirm({ title: 'Publish this post?', description: 'It goes live right away.', from }),
    ),
  danger: async (from) =>
    report(
      await confirm({
        title: 'Delete project?',
        description: 'All 14 files will be removed. This cannot be undone.',
        tone: 'danger',
        confirm: 'Delete',
        from,
      }),
    ),
  async: async (from) =>
    report(
      await dialog({
        title: 'Send the invoice?',
        description: 'The client receives an email with a payment link.',
        tone: 'info',
        confirm: 'Send',
        cancel: 'Not now',
        from,
        onConfirm: async () => {
          await wait(1500)
          return { sent: true }
        },
      }).result,
    ),
  failing: async (from) =>
    report(
      await dialog({
        title: 'Sync now?',
        confirm: 'Sync',
        cancel: 'Cancel',
        from,
        onConfirm: async () => {
          await wait(800)
          throw new Error('The server did not respond. Try again.')
        },
      }).result,
    ),
  tone: async (from, button) => {
    const tone = button.dataset.tone as Tone
    report(
      await dialog({ title: `A ${tone} message`, description: 'Tone sets the icon.', tone, from })
        .result,
    )
  },
  stack: (from) => {
    dialog({
      title: 'Edit profile',
      description: 'Close this to see the confirmation stacked on top.',
      confirm: 'Discard changes…',
      cancel: 'Keep editing',
      from,
      onConfirm: async () =>
        (await confirm({ title: 'Discard changes?', tone: 'danger', confirm: 'Discard' }))
          ? undefined
          : false,
    })
  },
  queue: (from) => {
    for (const step of [1, 2, 3]) {
      dialog({ title: `Step ${step} of 3`, stacking: 'queue', confirm: 'Next', from })
    }
  },
  sheet: (from) => {
    dialog({
      title: 'Share',
      description: 'Sheets slide up from the bottom edge.',
      presentation: 'sheet',
      cancel: 'Cancel',
      from,
    })
  },
  timer: async (from) =>
    report(
      await dialog({ title: 'Saved', tone: 'success', timer: 3000, confirm: false, from }).result,
    ),
  update: async (from) => {
    const handle = dialog({
      title: 'Uploading 3 files…',
      description: 'Hang tight, this takes a moment.',
      confirm: false,
      dismissible: false,
      from,
    })
    await wait(1600)
    handle.update({
      title: 'Upload complete',
      description: '3 files are now in your library.',
      tone: 'success',
      confirm: 'Done',
      dismissible: true,
    })
    report(await handle.result)
  },
  toastPill: () => toast.success('Saved'),
  toastCard: () =>
    toast('Message archived', {
      description: 'It moved to the Archive folder.',
      action: { label: 'Undo', onClick: () => report('undo') },
    }),
  toastPromise: () => {
    void toast
      .promise(
        wait(1800).then(() => 3),
        {
          loading: 'Uploading…',
          success: (count) => ({ title: 'Upload complete', description: `${count} files added.` }),
          error: 'Upload failed',
        },
      )
      .then(report)
  },
  toastError: () =>
    toast.error('Payment failed', {
      description: 'Your card was declined.',
      closeButton: true,
      duration: 8000,
    }),
  toastBurst: () => {
    for (const [index, name] of ['One', 'Two', 'Three', 'Four', 'Five'].entries()) {
      setTimeout(() => toast.info(`Notification ${name}`), index * 180)
    }
  },
  toastModal: (from) => {
    dialog({
      title: 'A modal dialog',
      description: 'Toasts opened now stay above it, and you can still click them.',
      confirm: 'Show a toast',
      cancel: 'Close',
      from,
      onConfirm: () => {
        toast('Hello from above', { action: { label: 'Dismiss', onClick: () => {} } })
        return false
      },
    })
  },
  locked: (from) => {
    dialog({
      title: 'Accept the terms to continue',
      description: 'Escape and backdrop clicks are ignored.',
      dismissible: false,
      confirm: 'Accept',
      from,
    })
  },
  rich: (from) => {
    dialog({
      title: 'What’s new',
      description: html(
        'Strings are text. <strong>Markup</strong> is opt-in via <code>html()</code>.',
      ),
      body: (slot) => {
        const list = document.createElement('ul')
        for (const item of ['Native <dialog>', 'Spring motion', 'Bottom sheets']) {
          const li = document.createElement('li')
          li.textContent = item
          list.append(li)
        }
        slot.append(list)
      },
      closeButton: true,
      from,
    })
  },
}

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>(
    '[data-demo],[data-theme],[data-position]',
  )
  if (!button) return
  const position = button.dataset.position as ToastPosition | undefined
  if (position) {
    configure({ toast: { position } })
    for (const other of document.querySelectorAll('[data-position]')) {
      other.setAttribute('aria-pressed', String(other === button))
    }
    toast(`Now at ${position}`)
    return
  }
  const theme = button.dataset.theme as Theme | undefined
  if (theme) {
    configure({ theme })
    for (const other of document.querySelectorAll('[data-theme]')) {
      other.setAttribute('aria-pressed', String(other === button))
    }
    document.documentElement.style.colorScheme = theme === 'auto' ? 'light dark' : theme
    return
  }
  // The listener is delegated, so point the morph at the button itself.
  void demos[button.dataset.demo ?? '']?.(event, button)
})
