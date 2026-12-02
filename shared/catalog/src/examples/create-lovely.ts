import { createLovely } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'create-lovely',
  title: 'Isolated instance',
  description:
    'createLovely() gives its own config and dialog stack: micro-frontends, widgets in a shadow root, tests. It does not touch the global defaults.',
  category: 'advanced',
  tags: ['createLovely', 'instance', 'isolation', 'micro-frontend', 'shadow dom', 'target'],
  async run() {
    const host = document.createElement('div')
    document.body.append(host)
    const widget = createLovely({
      target: host,
      theme: 'dark',
      skin: 'minimal',
      toast: { position: 'top-center', duration: 2000 },
    })
    const ok = await widget.confirm('Leave the chat?', 'Your conversation is saved.')
    if (ok) widget.toast('See you soon')
    await new Promise((resolve) => setTimeout(resolve, 2500))
    host.remove()
  },
})
