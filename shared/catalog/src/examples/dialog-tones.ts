import { dialog, type Tone } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'dialog-tones',
  title: 'Every tone',
  description:
    'neutral, success, danger, warning, info and question: each sets the icon and accent.',
  category: 'dialog',
  tags: ['tone', 'icon', 'success', 'danger', 'warning', 'info', 'question', 'neutral'],
  async run() {
    const tones: Tone[] = ['neutral', 'success', 'danger', 'warning', 'info', 'question']
    for (const tone of tones) {
      await dialog({ title: `A ${tone} message`, description: 'The tone picks the icon.', tone })
        .result
    }
  },
})
