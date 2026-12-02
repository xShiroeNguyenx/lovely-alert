import { form } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'form-async-validate',
  title: 'Async field validation',
  description:
    'A field’s validate runs after the browser’s own checks and may be async. Return a message to reject the value.',
  category: 'form',
  tags: ['form', 'validate', 'async', 'email', 'invite', 'server check'],
  async run() {
    const invite = await form({
      title: 'Invite a teammate',
      description: 'They get an email with a link to join.',
      icon: true,
      tone: 'info',
      confirm: 'Send invite',
      fields: {
        email: {
          type: 'email',
          label: 'Email',
          placeholder: 'name@example.com',
          required: true,
          validate: async (value) => {
            await new Promise((resolve) => setTimeout(resolve, 400)) // ask your server
            return value === 'taken@example.com' ? 'Already a member.' : undefined
          },
        },
        role: {
          type: 'radio',
          label: 'Role',
          options: [
            { value: 'viewer', label: 'Viewer' },
            { value: 'editor', label: 'Editor' },
          ],
          value: 'viewer',
        },
      },
    })
    console.log(invite) // { email: string, role: string } | null
  },
})
