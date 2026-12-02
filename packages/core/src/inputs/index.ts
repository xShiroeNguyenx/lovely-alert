// Rich form fields, kept out of the main entry so apps only pay for the ones they use.
//   import { otp, rating, tags } from 'lovely-alert/inputs'
//   await form({ fields: { code: otp({ label: 'Code' }) } })
export { type OtpOptions, otp } from './otp'
export { type RatingOptions, rating } from './rating'
export { splitTags, type TagsOptions, tags } from './tags'
