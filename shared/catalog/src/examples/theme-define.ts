import { alert, defineTheme } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'theme-define',
  title: 'Define a theme',
  description:
    'defineTheme applies tokens to every dialog and toast and returns the CSS (save it to a file if you prefer). A `{ light, dark }` value follows the colour scheme.',
  category: 'theme',
  tags: ['theme', 'tokens', 'defineTheme', 'accent', 'radius', 'dark mode', 'css'],
  async run() {
    const css = defineTheme({
      accent: { light: '#6d28d9', dark: '#a78bfa' },
      onAccent: { light: '#ffffff', dark: '#1e1b4b' },
      radius: '20px',
      font: 'system-ui, sans-serif',
    })
    console.log(css) // @layer lovely-alert.skins { … }
    await alert({ title: 'Purple, rounder', description: 'Every overlay now uses these tokens.' })
  },
})
