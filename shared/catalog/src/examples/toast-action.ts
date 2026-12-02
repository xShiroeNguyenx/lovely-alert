import { toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'toast-action',
  title: 'Toast card with an action',
  description:
    'A description or an action turns the pill into a card. Return `false` from onClick to keep it open.',
  category: 'toast',
  tags: ['toast', 'action', 'undo', 'card', 'description', 'closeButton', 'duration'],
  async run() {
    toast('Message archived', {
      description: 'It moved to the Archive folder.',
      action: { label: 'Undo', onClick: () => console.log('undo') },
    })
    toast.error('Payment failed', {
      description: 'Your card was declined.',
      closeButton: true,
      duration: 8000,
      onDismiss: (reason) => console.log('dismissed by', reason),
    })
  },
})
