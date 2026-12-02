import { type ToastPosition, toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'toast-positions',
  title: 'Positions',
  description:
    'Six corners and edges; `start`/`end` follow the text direction. Set it per toast or for all with configure().',
  category: 'toast',
  tags: ['toast', 'position', 'top', 'bottom', 'corner', 'rtl'],
  async run() {
    const positions: ToastPosition[] = [
      'top-start',
      'top-center',
      'top-end',
      'bottom-start',
      'bottom-center',
      'bottom-end',
    ]
    for (const position of positions) toast(position, { position })
  },
})
