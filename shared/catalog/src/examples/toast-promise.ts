import { toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'toast-promise',
  title: 'Follow a promise',
  description:
    'toast.promise shows a loading toast that turns into success or error in place, and returns the same promise.',
  category: 'toast',
  tags: ['toast', 'promise', 'loading', 'upload', 'async', 'fetch'],
  async run() {
    const upload = new Promise<number>((resolve) => setTimeout(() => resolve(3), 1200))
    const count = await toast.promise(upload, {
      loading: 'Uploading…',
      success: (files) => ({ title: 'Upload complete', description: `${files} files added.` }),
      error: (reason) => `Upload failed: ${String(reason)}`,
    })
    console.log(count) // 3
  },
})
