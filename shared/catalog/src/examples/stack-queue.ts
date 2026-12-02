import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'stack-queue',
  title: 'Queue',
  description:
    '`stacking: "queue"` waits for the dialogs before it to close, so several calls show one after another.',
  category: 'stacking',
  tags: ['queue', 'stacking', 'sequence', 'onboarding'],
  async run() {
    const handles = [1, 2, 3].map((step) =>
      dialog({ title: `Tip ${step} of 3`, stacking: 'queue', confirm: 'Next' }),
    )
    await Promise.all(handles.map((handle) => handle.result))
  },
})
