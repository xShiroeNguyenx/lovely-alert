import { form } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'form-fields',
  title: 'Every built-in field',
  description:
    'Text (and its HTML types), textarea, number, range, select, radio, checkbox and switch. The result is typed per field.',
  category: 'form',
  tags: ['form', 'fields', 'select', 'radio', 'checkbox', 'switch', 'textarea', 'range', 'date'],
  async run() {
    const values = await form({
      title: 'New event',
      confirm: 'Create',
      fields: {
        name: { label: 'Name', placeholder: 'Team offsite', required: true },
        email: { type: 'email', label: 'Organizer email', autocomplete: 'email' },
        date: { type: 'date', label: 'Date' },
        color: { type: 'color', label: 'Colour', value: '#6d28d9' },
        notes: { type: 'textarea', label: 'Notes', rows: 3, maxLength: 500 },
        guests: { type: 'number', label: 'Guests', min: 1, max: 200, value: 10 },
        budget: { type: 'range', label: 'Budget', min: 0, max: 5000, step: 100, value: 1500 },
        room: {
          type: 'select',
          label: 'Room',
          placeholder: 'Choose…',
          options: ['Atrium', 'Library', { value: 'roof', label: 'Roof terrace', disabled: true }],
        },
        visibility: {
          type: 'radio',
          label: 'Visibility',
          options: [
            { value: 'team', label: 'Team only' },
            { value: 'company', label: 'Whole company' },
          ],
          value: 'team',
        },
        reminder: { type: 'checkbox', label: 'Remind me the day before', value: true },
        public: { type: 'switch', label: 'List on the calendar', hint: 'Visible to guests.' },
      },
    })
    console.log(values) // { name: string, guests: number | null, reminder: boolean, … } | null
  },
})
