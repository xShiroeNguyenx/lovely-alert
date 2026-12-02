import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'dialog-update',
  title: 'Update in place',
  description: 'Keep the handle and change the open dialog: it morphs to its new size.',
  category: 'dialog',
  tags: ['update', 'handle', 'progress', 'loading'],
  async run() {
    const handle = dialog({
      title: 'Uploading 3 files…',
      description: 'Hang tight, this takes a moment.',
      confirm: false,
      dismissible: false,
    })
    await new Promise((resolve) => setTimeout(resolve, 1500))
    handle.update({
      title: 'Upload complete',
      description: '3 files are now in your library.',
      tone: 'success',
      confirm: 'Done',
      dismissible: true,
    })
    await handle.result
  },
})
