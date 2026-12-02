import { steps } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'steps-wizard',
  title: 'Multi-step form',
  description:
    'steps() shows several forms in one dialog with a progress bar. Next validates the current step; Back keeps what was typed.',
  category: 'form',
  tags: ['steps', 'wizard', 'onboarding', 'multi-step', 'progress'],
  async run() {
    const answers = await steps(
      [
        {
          title: 'Create your account',
          fields: {
            email: { type: 'email', label: 'Work email', required: true },
            password: { type: 'password', label: 'Password', minLength: 8, required: true },
          },
        },
        {
          title: 'About your team',
          fields: {
            team: { label: 'Team name', required: true },
            size: { type: 'select', label: 'Team size', options: ['1–5', '6–20', '21+'] },
          },
        },
      ],
      { confirm: 'Create account' },
    )
    console.log(answers) // [{ email, password }, { team, size }] | null
  },
})
