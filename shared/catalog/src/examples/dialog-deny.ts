import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'dialog-deny',
  title: 'Three choices',
  description: 'Confirm, deny and cancel. The result tells you which one was taken.',
  category: 'dialog',
  tags: ['deny', 'cancel', 'result', 'save', 'unsaved changes'],
  async run() {
    const result = await dialog({
      title: 'Save changes before closing?',
      description: 'Your edits will be lost if you do not save them.',
      tone: 'warning',
      confirm: 'Save',
      deny: 'Discard',
      cancel: 'Cancel',
    }).result
    if (result.status === 'confirmed') console.log('save')
    else if (result.status === 'denied') console.log('discard')
    else console.log('dismissed by', result.reason)
  },
})
