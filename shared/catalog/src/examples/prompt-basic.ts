import { prompt, toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'prompt-basic',
  title: 'Prompt',
  description: 'Ask for one value. Resolves with it, or `null` if dismissed.',
  category: 'form',
  tags: ['prompt', 'input', 'text', 'rename', 'validate'],
  async run() {
    const name = await prompt({
      title: 'Rename this board',
      description: 'Everyone with access will see the new name.',
      label: 'Board name',
      value: 'Q3 roadmap',
      required: true,
      validate: (value) => (value.length > 40 ? 'Keep it under 40 characters.' : undefined),
      confirm: 'Rename',
    })
    if (name !== null) toast.success(`Renamed to ${name}`)
  },
})
