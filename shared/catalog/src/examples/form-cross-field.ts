import { form, toast } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'form-cross-field',
  title: 'Cross-field checks and onSubmit',
  description:
    'Form-level validate compares fields and returns messages by name (or one string for the whole form). onSubmit runs with the valid values while the button shows progress.',
  category: 'form',
  tags: ['form', 'validate', 'password', 'match', 'onSubmit', 'cross-field'],
  async run() {
    await form({
      title: 'Change password',
      confirm: 'Save',
      fields: {
        password: { type: 'password', label: 'New password', minLength: 8, required: true },
        repeat: { type: 'password', label: 'Repeat it', required: true },
      },
      validate: (values) =>
        values.password === values.repeat ? undefined : { repeat: 'The passwords do not match.' },
      onSubmit: async () => {
        await new Promise((resolve) => setTimeout(resolve, 600)) // save it
        toast.success('Password changed')
      },
    })
  },
})
