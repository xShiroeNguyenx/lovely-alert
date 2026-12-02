import { confirm, toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'confirm-basic',
  title: 'Confirm',
  description: 'Ask a yes/no question. Resolves `true` only when the confirm button was pressed.',
  category: 'dialog',
  tags: ['confirm', 'basic', 'question', 'boolean'],
  async run() {
    const ok = await confirm({
      title: 'Publish this post?',
      description: 'It goes live right away.',
      confirm: 'Publish',
    })
    if (ok) toast.success('Published')
  },
})
