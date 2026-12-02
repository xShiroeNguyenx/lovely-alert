import { dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'dialog-custom',
  title: 'Eyebrow, close button, width',
  description:
    'An eyebrow line, a custom icon, a corner close button, a wider surface and an extra class.',
  category: 'dialog',
  tags: ['eyebrow', 'closeButton', 'width', 'icon', 'class', 'customize'],
  async run() {
    await dialog({
      eyebrow: 'Release notes',
      title: 'Version 2 is here',
      description: 'Faster sync, offline mode and a new editor.',
      icon: '🎉',
      closeButton: true,
      width: '34rem',
      class: 'release-dialog',
      confirm: 'Take a look',
    }).result
  },
})
