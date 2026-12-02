import { form, type StandardSchemaV1 } from 'lovely-alert'
import { defineExample } from '../define.js'

export default defineExample({
  id: 'form-schema',
  title: 'Standard Schema validation',
  description:
    'Pass any Standard Schema (Zod, Valibot, ArkType…) as `schema`; issues land next to their fields and the result is the schema’s output. A tiny hand-written schema stands in here.',
  category: 'form',
  tags: ['form', 'schema', 'standard schema', 'zod', 'valibot', 'arktype', 'validation'],
  async run() {
    // With Zod this would be: z.object({ name: z.string().min(2), age: z.number().min(18) })
    const signup: StandardSchemaV1<unknown, { name: string; age: number }> = {
      '~standard': {
        version: 1,
        vendor: 'example',
        validate(input) {
          const { name, age } = input as { name: string; age: number | null }
          const issues = []
          if (name.length < 2) issues.push({ message: 'At least 2 characters.', path: ['name'] })
          if (age === null || age < 18) {
            issues.push({ message: 'You must be 18 or older.', path: ['age'] })
          }
          return issues.length > 0 ? { issues } : { value: { name, age: age ?? 0 } }
        },
      },
    }
    const person = await form({
      title: 'Create an account',
      confirm: 'Sign up',
      schema: signup,
      fields: {
        name: { label: 'Name' },
        age: { type: 'number', label: 'Age' },
      },
    })
    console.log(person) // { name: string, age: number } | null
  },
})
