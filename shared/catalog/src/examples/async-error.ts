import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'async-error',
  title: 'Errors inside the dialog',
  description:
    'Throw from onConfirm and the message is shown in the dialog, which stays open so the user can retry. Return `false` to stay open silently.',
  category: 'async',
  tags: ['onConfirm', 'error', 'throw', 'retry', 'validation'],
  async run() {
    let attempts = 0
    await dialog({
      title: 'Sync now?',
      description: 'The first attempt fails on purpose; try again.',
      confirm: 'Sync',
      cancel: 'Cancel',
      onConfirm: async () => {
        await new Promise((resolve) => setTimeout(resolve, 500))
        attempts += 1
        if (attempts === 1) throw new Error('The server did not respond. Try again.')
      },
    }).result
  },
})
