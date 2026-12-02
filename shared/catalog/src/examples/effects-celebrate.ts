import { dialog } from 'lovely-alert'
import { chime, confetti } from 'lovely-alert/effects'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'effects-celebrate',
  title: 'Confetti and chime',
  description:
    'confetti() bursts above any open dialog (it skips itself with reduced motion). chime() plays a short cue for a tone; browsers only allow sound after a user gesture.',
  category: 'effects',
  tags: ['confetti', 'chime', 'sound', 'celebrate', 'success', 'effects'],
  async run() {
    await dialog({
      title: 'You did it!',
      description: 'Your first project is live.',
      tone: 'success',
      confirm: 'Celebrate',
      onConfirm: () => {
        void chime('success') // called from the click, so the browser allows audio
        void confetti({ count: 160, origin: { x: 0.5, y: 0.4 } })
      },
    }).result
  },
})
