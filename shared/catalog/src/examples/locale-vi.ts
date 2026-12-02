import { createLovely } from 'lovely-alert'
import vi from 'lovely-alert/locales/vi'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'locale-vi',
  title: 'Vietnamese labels',
  description:
    'Built-in labels (OK, Cancel, Next, step counter…) come from a locale. Pass it to configure() for the whole app, or to an instance.',
  category: 'advanced',
  tags: ['locale', 'i18n', 'vietnamese', 'vi', 'translation', 'language'],
  async run() {
    const lovely = createLovely({ locale: vi })
    await lovely.steps([
      { title: 'Thông tin', fields: { name: { label: 'Họ tên', required: true } } },
      { title: 'Liên hệ', fields: { email: { type: 'email', label: 'Email' } } },
    ])
  },
})
