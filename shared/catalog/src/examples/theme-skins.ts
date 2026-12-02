import { defineTheme, dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'theme-skins',
  title: 'Skins',
  description:
    'Built-in skins `glass` and `minimal`, plus your own named theme. Pick one per dialog with `skin`, or for all with configure({ skin }).',
  category: 'theme',
  tags: ['skin', 'glass', 'minimal', 'theme', 'named theme', 'dark'],
  async run() {
    defineTheme({ accent: '#0f766e', radius: '6px' }, { name: 'teal' })
    await dialog({ title: 'Glass', description: 'Translucent surface.', skin: 'glass' }).result
    await dialog({ title: 'Minimal', description: 'Flat, no icon badge.', skin: 'minimal' }).result
    await dialog({
      title: 'Teal',
      description: 'Your named theme, forced dark.',
      skin: 'teal',
      theme: 'dark',
    }).result
  },
})
