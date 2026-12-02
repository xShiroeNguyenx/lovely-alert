import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'dialog-sheet',
  title: 'Bottom sheet',
  description:
    'A sheet slides up from the bottom edge and can be dragged down to dismiss. `auto` (the default) picks a sheet on narrow screens.',
  category: 'dialog',
  tags: ['sheet', 'presentation', 'mobile', 'drag', 'bottom'],
  async run() {
    await dialog({
      title: 'Share',
      description: 'Sheets slide up from the bottom edge.',
      presentation: 'sheet',
      confirm: 'Copy link',
      cancel: 'Cancel',
    }).result
  },
})
