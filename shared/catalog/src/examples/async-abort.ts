import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'async-abort',
  title: 'Close with an AbortSignal',
  description:
    'Pass a signal and the dialog is dismissed (reason `abort`) when it aborts: route changes, timeouts, fetch cancellation.',
  category: 'async',
  tags: ['signal', 'abort', 'AbortController', 'cancel', 'timeout'],
  async run() {
    const controller = new AbortController()
    setTimeout(() => controller.abort(), 3000)
    const result = await dialog({
      title: 'Waiting for the other device…',
      description: 'This closes by itself when the controller aborts.',
      confirm: false,
      cancel: 'Stop waiting',
      signal: controller.signal,
    }).result
    console.log(result) // { status: 'dismissed', reason: 'abort' }
  },
})
