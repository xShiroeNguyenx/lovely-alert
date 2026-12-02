import { form } from 'lovely-alert'
import { rating, tags } from 'lovely-alert/inputs'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'inputs-rating-tags',
  title: 'Rating and tags',
  description: 'Star ratings and a tag input from lovely-alert/inputs, mixed with built-in fields.',
  category: 'inputs',
  tags: ['rating', 'stars', 'tags', 'feedback', 'chips', 'inputs'],
  async run() {
    const feedback = await form({
      title: 'How was your experience?',
      confirm: 'Send feedback',
      fields: {
        score: rating({ label: 'Rating', max: 5, required: true }),
        topics: tags({
          label: 'Topics',
          hint: 'Press Enter or comma to add.',
          placeholder: 'speed, design…',
          value: ['design'],
          max: 5,
        }),
        note: { type: 'textarea', label: 'Anything else?', rows: 3 },
      },
    })
    console.log(feedback) // { score: number | null, topics: string[], note: string } | null
  },
})
