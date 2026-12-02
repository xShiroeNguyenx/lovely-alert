import { configure, toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'toast-queue',
  title: 'Limit and queue',
  description:
    'At most `max` toasts show at once; the rest wait their turn. Defaults: 3 at a time, 4 seconds each, bottom-end.',
  category: 'toast',
  tags: ['toast', 'max', 'queue', 'duration', 'configure', 'limit'],
  async run() {
    configure({ toast: { max: 2, duration: 2500, position: 'top-center' } })
    for (const name of ['One', 'Two', 'Three', 'Four', 'Five']) {
      toast.info(`Notification ${name}`)
    }
  },
})
