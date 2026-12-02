import { confirm, toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'confirm-destructive',
  title: 'Destructive confirm',
  description:
    'The danger tone colours the icon and the confirm button red, and the dialog is announced as an alertdialog.',
  category: 'dialog',
  tags: ['confirm', 'danger', 'delete', 'destructive', 'tone'],
  async run() {
    const ok = await confirm({
      title: 'Delete project?',
      description: 'All 14 files will be removed. This cannot be undone.',
      tone: 'danger',
      confirm: { label: 'Delete', variant: 'danger' },
      cancel: 'Keep it',
    })
    if (ok) toast.error('Project deleted')
  },
})
