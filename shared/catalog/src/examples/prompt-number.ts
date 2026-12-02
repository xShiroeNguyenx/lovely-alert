import { prompt } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'prompt-number',
  title: 'Prompt with another field type',
  description: 'Pass any field as `input`; the result is typed from it (here `number | null`).',
  category: 'form',
  tags: ['prompt', 'number', 'input', 'field', 'typed'],
  async run() {
    const seats = await prompt({
      title: 'How many seats?',
      input: { type: 'number', label: 'Seats', min: 1, max: 50, value: 5, required: true },
      confirm: 'Update plan',
    })
    console.log(seats) // a number, or null when dismissed
  },
})
