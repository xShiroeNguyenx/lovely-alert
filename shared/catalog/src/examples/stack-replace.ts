import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'stack-replace',
  title: 'Replace',
  description:
    '`stacking: "replace"` dismisses whatever is open (reason `replaced`) before showing the new dialog.',
  category: 'stacking',
  tags: ['replace', 'stacking', 'single', 'session expired'],
  async run() {
    const first = dialog({ title: 'Loading your workspace…', confirm: false })
    const second = dialog({
      title: 'Session expired',
      description: 'Please sign in again.',
      tone: 'warning',
      stacking: 'replace',
      confirm: 'Sign in',
    })
    console.log(await first.result) // { status: 'dismissed', reason: 'replaced' }
    await second.result
  },
})
