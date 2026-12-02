import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'dialog-locked',
  title: 'No implicit dismissal',
  description:
    '`dismissible: false` ignores Escape and backdrop clicks; only the buttons close it.',
  category: 'dialog',
  tags: ['dismissible', 'escape', 'backdrop', 'modal', 'terms'],
  async run() {
    await dialog({
      title: 'Accept the terms to continue',
      description: 'Escape and backdrop clicks are ignored.',
      dismissible: false,
      confirm: 'Accept',
    }).result
  },
})
