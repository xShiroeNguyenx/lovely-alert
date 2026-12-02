/** Every string the library renders on its own. Ship a locale by providing this object. */
export interface Messages {
  ok: string
  confirm: string
  cancel: string
  close: string
  /** Announced to assistive tech while a confirm action is pending. */
  loading: string
  /** Fallback shown when a confirm handler throws something without a message. */
  error: string
  /** Accessible name of the toast region. */
  notifications: string
  /** `steps()`: go to the previous step. */
  back: string
  /** `steps()`: go to the next step. */
  next: string
  /** `steps()` progress. Placeholders: `{current}`, `{total}`. */
  step: string
  /** A required custom field (tags, rating…) was left empty. */
  required: string
  /** Remove button of a tag. Placeholder: `{item}`. */
  remove: string
  /** A one-time code is missing characters. Placeholder: `{length}`. */
  codeIncomplete: string
  /** Name of one rating option. Placeholders: `{value}`, `{max}`. */
  rating: string
}

export const en: Messages = {
  ok: 'OK',
  confirm: 'Confirm',
  cancel: 'Cancel',
  close: 'Close',
  loading: 'Working…',
  error: 'Something went wrong. Please try again.',
  notifications: 'Notifications',
  back: 'Back',
  next: 'Next',
  step: 'Step {current} of {total}',
  required: 'Please fill out this field.',
  remove: 'Remove {item}',
  codeIncomplete: 'Enter all {length} characters.',
  rating: '{value} of {max}',
}

/** Fill `{name}` placeholders in a message. Unknown placeholders become empty. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''))
}
