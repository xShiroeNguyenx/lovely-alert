import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'dialog-timer',
  title: 'Auto-close timer',
  description: 'Dismiss on its own after a delay. `confirm: false` leaves the button out.',
  category: 'dialog',
  tags: ['timer', 'auto close', 'duration'],
  async run() {
    const result = await dialog({
      title: 'Saved',
      tone: 'success',
      timer: 2000,
      confirm: false,
    }).result
    console.log(result) // { status: 'dismissed', reason: 'timer' }
  },
})
