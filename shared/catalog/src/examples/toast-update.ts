import { toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'toast-update',
  title: 'Update a toast',
  description:
    'Change a toast through its handle, or show another with the same `id` to replace it instead of stacking a new one.',
  category: 'toast',
  tags: ['toast', 'update', 'id', 'handle', 'dedupe', 'progress'],
  async run() {
    const handle = toast.loading('Exporting 0%')
    for (const percent of [25, 50, 75]) {
      await new Promise((resolve) => setTimeout(resolve, 300))
      handle.update({ title: `Exporting ${percent}%` })
    }
    handle.update({ title: 'Export ready', tone: 'success', duration: 4000 })

    // Same id: the second call updates the first toast.
    toast('Offline', { id: 'network', tone: 'warning' })
    toast('Back online', { id: 'network', tone: 'success' })
  },
})
