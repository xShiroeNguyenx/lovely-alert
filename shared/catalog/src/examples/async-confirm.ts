import { dialog, toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'async-confirm',
  title: 'Async confirm action',
  description:
    'onConfirm runs while the button shows a loading state. Its return value becomes the result.',
  category: 'async',
  tags: ['onConfirm', 'async', 'loading', 'await', 'api call'],
  async run() {
    const result = await dialog({
      title: 'Send the invoice?',
      description: 'The client receives an email with a payment link.',
      tone: 'info',
      confirm: 'Send',
      cancel: 'Not now',
      onConfirm: async () => {
        await new Promise((resolve) => setTimeout(resolve, 800)) // your API call
        return { sent: true }
      },
    }).result
    if (result.status === 'confirmed' && result.value.sent) toast.success('Invoice sent')
  },
})
