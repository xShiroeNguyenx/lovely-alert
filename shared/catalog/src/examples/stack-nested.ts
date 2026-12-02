import { confirm, dialog } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'stack-nested',
  title: 'Nested confirmation',
  description:
    'A dialog opened while another is open stacks on top (the default). Escape closes only the top one.',
  category: 'stacking',
  tags: ['stack', 'nested', 'confirm', 'discard'],
  async run() {
    await dialog({
      title: 'Edit profile',
      description: 'Discarding asks again, in a dialog stacked on top.',
      confirm: 'Discard changes…',
      cancel: 'Keep editing',
      onConfirm: async () => {
        const sure = await confirm({
          title: 'Discard changes?',
          tone: 'danger',
          confirm: 'Discard',
        })
        return sure ? undefined : false
      },
    }).result
  },
})
