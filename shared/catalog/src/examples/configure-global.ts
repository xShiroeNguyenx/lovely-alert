import { alert, configure } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'configure-global',
  title: 'Global configuration',
  description:
    'configure() changes the defaults for everything opened afterwards: colour scheme, skin, labels, scroll lock and toast defaults.',
  category: 'advanced',
  tags: ['configure', 'config', 'defaults', 'theme', 'dark mode', 'locale', 'scrollLock'],
  async run() {
    configure({
      theme: 'dark',
      skin: 'glass',
      scrollLock: true,
      locale: { ok: 'Got it' },
      toast: { position: 'top-end', max: 4, duration: 5000 },
    })
    await alert('Dark glass everywhere', 'Every dialog opened from now on uses these settings.')
  },
})
