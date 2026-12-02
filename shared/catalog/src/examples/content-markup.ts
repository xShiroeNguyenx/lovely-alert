import { dialog, html, trusted } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'content-markup',
  title: 'Markup and render functions',
  description:
    'Strings are always text. Opt into markup with html() (sanitized), trusted() (as-is, you vouch for it) or a render function that fills the slot and may return a cleanup.',
  category: 'content',
  tags: ['html', 'trusted', 'render', 'body', 'markup', 'sanitize', 'xss', 'cleanup'],
  async run() {
    await dialog({
      title: 'What’s new',
      description: html('Strings are text. <strong>Markup</strong> is opt-in.'),
      icon: trusted('<span aria-hidden="true">✨</span>'),
      body: (slot) => {
        const list = document.createElement('ul')
        for (const item of ['Native <dialog>', 'Spring motion', 'Bottom sheets']) {
          const li = document.createElement('li')
          li.textContent = item
          list.append(li)
        }
        slot.append(list)
        const timer = setInterval(() => console.log('still open'), 1000)
        return () => clearInterval(timer)
      },
      closeButton: true,
    }).result
  },
})
