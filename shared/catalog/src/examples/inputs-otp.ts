import { form } from 'lovely-alert'
import { otp } from 'lovely-alert/inputs'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'inputs-otp',
  title: 'One-time code',
  description:
    'otp() is one real input over the boxes, so paste, SMS autofill and screen readers just work. autoSubmit confirms on the last character.',
  category: 'inputs',
  tags: ['otp', 'one-time code', '2fa', 'verification', 'pin', 'inputs'],
  async run() {
    const result = await form({
      title: 'Two-step verification',
      description: 'Enter the code from your authenticator app.',
      confirm: 'Verify',
      fields: { code: otp({ length: 6, autoSubmit: true }) },
    })
    console.log(result?.code) // '123456'
  },
})
