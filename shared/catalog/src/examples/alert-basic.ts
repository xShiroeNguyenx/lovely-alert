import { alert } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'alert-basic',
  title: 'Alert',
  description: 'A message with a single OK button. The promise resolves once it is gone.',
  category: 'dialog',
  tags: ['alert', 'basic', 'message'],
  async run() {
    await alert('Changes saved', 'Your profile is up to date.')
  },
})
