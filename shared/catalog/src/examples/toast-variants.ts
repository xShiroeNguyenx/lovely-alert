import { toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'toast-variants',
  title: 'Toast variants',
  description:
    'A title alone is a compact pill. Each tone has a shortcut; toast.error is an alias of toast.danger.',
  category: 'toast',
  tags: ['toast', 'success', 'error', 'warning', 'info', 'loading', 'pill', 'notification'],
  async run() {
    toast('Copied to clipboard')
    toast.success('Saved')
    toast.error('Upload failed')
    toast.warning('Battery low')
    toast.info('New version available')
    const loading = toast.loading('Syncing…')
    await new Promise((resolve) => setTimeout(resolve, 1000))
    loading.update({ title: 'Synced', tone: 'success', duration: 3000 })
  },
})
