import { type Content, isMarkup, setContent } from '../content'
import { openDialog } from '../dialog/controller'
import type { ActionInput, DialogOptions, Tone } from '../dialog/types'
import { format } from '../i18n'
import { prefersReducedMotion } from '../motion/morph'
import { adoptStyles, messages, type Scope } from '../scope'
import formCss from '../styles/form.css?inline'
import { type FieldRuntime, mountFields } from './fields'
import type {
  Field,
  FieldCheck,
  Fields,
  FieldValue,
  FormErrors,
  FormOutput,
  FormValues,
  StandardSchemaV1,
  TextField,
} from './types'
import { firstInvalid, type SortedErrors, sortIssues, sortReturned } from './validate'

type Shared = Omit<DialogOptions<never>, 'body' | 'onConfirm' | 'onDeny' | 'onClose' | 'deny'>

/** What a form checks and returns. Shared by `form()` and each step of `steps()`. */
interface FormRules<F extends Fields, S> {
  fields: F
  /** Content shown above the fields. */
  body?: Content
  /** A Standard Schema (Zod, Valibot, ArkType…). Runs once every field passes its own checks. */
  schema?: S
  /** Cross-field checks, after the schema. Return a message per field, or one for the form. */
  validate?: (values: FormValues<F>) => FormErrors | undefined | Promise<FormErrors | undefined>
}

export interface FormOptions<F extends Fields, S extends StandardSchemaV1 | undefined = undefined>
  extends Shared,
    FormRules<F, S> {
  /**
   * Runs with the valid output while the confirm button shows progress.
   * Return `false` to keep the form open; throw to show the error in it.
   */
  onSubmit?: (output: FormOutput<F, S>) => unknown
}

export type PromptOptions<F extends Field = TextField> = Shared & {
  /** The field to ask with. Default: a text input. */
  input?: F
  label?: Content
  placeholder?: string
  value?: string
  required?: boolean
  validate?: (value: FieldValue<F>) => FieldCheck | Promise<FieldCheck>
}

export interface StepOptions<
  F extends Fields = Fields,
  S extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
> extends FormRules<F, S> {
  title?: Content
  description?: Content
  icon?: DialogOptions['icon']
  tone?: Tone
  /** Label of the forward button. Default: "Next", or "Confirm" on the last step. */
  confirm?: ActionInput
}

export type StepsOptions = Omit<
  Shared,
  'title' | 'description' | 'icon' | 'confirm' | 'eyebrow'
> & {
  /** Label of the last step's button. */
  confirm?: ActionInput
}

/**
 * One step's output. Read straight off the step's own properties: inferring a schema type
 * parameter would fall back to its constraint when a step has no schema, and lose the fields.
 */
type StepOutput<S> = S extends { fields: infer F extends Fields }
  ? // biome-ignore lint/suspicious/noExplicitAny: matching any schema input.
    S extends { schema: StandardSchemaV1<any, infer O> }
    ? O
    : FormValues<F>
  : never

// biome-ignore lint/suspicious/noExplicitAny: inferring each step's own field types.
export type StepsOutput<S extends readonly StepOptions<any, any>[]> = {
  -readonly [K in keyof S]: StepOutput<S[K]>
}

type Collected = { ok: true; value: unknown } | { ok: false; formError: string }

const merge = (into: SortedErrors, from: SortedErrors): void => {
  Object.assign(into.fields, from.fields)
  into.form.push(...from.form)
}

/** Read and validate every field; show errors where they belong. */
async function collect(
  runtimes: FieldRuntime[],
  rules: FormRules<Fields, StandardSchemaV1 | undefined>,
): Promise<Collected> {
  const names = runtimes.map((runtime) => runtime.name)
  const values = Object.fromEntries(runtimes.map((runtime) => [runtime.name, runtime.read()]))
  const errors: SortedErrors = { fields: {}, form: [] }

  const checks = await Promise.all(runtimes.map((runtime) => runtime.check()))
  checks.forEach((message, index) => {
    const name = names[index]
    if (message && name) errors.fields[name] = message
  })

  let output: unknown = values
  const clean = (): boolean => Object.keys(errors.fields).length === 0 && errors.form.length === 0
  if (clean() && rules.schema) {
    const result = await rules.schema['~standard'].validate(values)
    if (result.issues) merge(errors, sortIssues(result.issues, names))
    else output = result.value
  }
  if (clean() && rules.validate) {
    merge(errors, sortReturned(await rules.validate(values as never), names))
  }

  for (const runtime of runtimes) runtime.setError(errors.fields[runtime.name] ?? null)
  const first = firstInvalid(names, errors.fields)
  if (first) runtimes.find((runtime) => runtime.name === first)?.focus()
  return clean() ? { ok: true, value: output } : { ok: false, formError: errors.form.join(' ') }
}

/** Turn a collect() result into what an onConfirm handler returns. */
function verdict(collected: Collected): false | { value: unknown } {
  if (collected.ok) return { value: collected.value }
  // A form-level message has no field to sit next to: show it in the dialog's error slot.
  if (collected.formError) throw new Error(collected.formError)
  return false
}

const readAll = (runtimes: FieldRuntime[]): Record<string, unknown> =>
  Object.fromEntries(runtimes.map((runtime) => [runtime.name, runtime.read()]))

/** A body renderer: optional content, then the fields. Reports the mounted fields. */
function fieldsBody(
  scope: Scope,
  rules: FormRules<Fields, unknown>,
  saved: Record<string, unknown> | undefined,
  mounted: (runtimes: FieldRuntime[]) => void,
): (slot: HTMLElement) => void {
  return (slot) => {
    const { container, runtimes } = mountFields(scope, rules.fields, saved)
    if (rules.body !== undefined && rules.body !== null && rules.body !== '') {
      const intro = document.createElement('div')
      intro.className = 'la-form-intro'
      setContent(intro, rules.body)
      slot.append(intro)
    }
    slot.append(container)
    mounted(runtimes)
  }
}

export async function formIn<F extends Fields, S extends StandardSchemaV1 | undefined>(
  scope: Scope,
  options: FormOptions<F, S>,
): Promise<FormOutput<F, S> | null> {
  adoptStyles(scope, 'form', formCss)
  const { fields, schema, validate, onSubmit, body, ...rest } = options
  const text = messages(scope)
  let runtimes: FieldRuntime[] = []
  const rules = { fields, schema, validate, body } as FormRules<
    Fields,
    StandardSchemaV1 | undefined
  >

  const result = await openDialog<{ value: unknown }>(scope, {
    cancel: text.cancel,
    // A stray click outside should not throw away what someone typed.
    dismissible: { outside: false },
    ...rest,
    body: fieldsBody(scope, rules, undefined, (mounted) => {
      runtimes = mounted
    }),
    onConfirm: async () => {
      const outcome = verdict(await collect(runtimes, rules))
      if (outcome && onSubmit && (await onSubmit(outcome.value as FormOutput<F, S>)) === false) {
        return false
      }
      return outcome
    },
  }).result
  return result.status === 'confirmed' ? (result.value.value as FormOutput<F, S>) : null
}

function isPromptOptions(input: unknown): input is PromptOptions<Field> {
  return (
    typeof input === 'object' &&
    input !== null &&
    !isMarkup(input) &&
    Object.getPrototypeOf(input) === Object.prototype
  )
}

export async function promptIn<F extends Field = TextField>(
  scope: Scope,
  input: Content | PromptOptions<F>,
): Promise<FieldValue<F> | null> {
  const options = (isPromptOptions(input) ? input : { title: input }) as PromptOptions<F>
  const { input: field, label, placeholder, value, required, validate, ...rest } = options
  const shorthand: Record<string, unknown> = { label, placeholder, value, required, validate }
  for (const key of Object.keys(shorthand)) if (shorthand[key] === undefined) delete shorthand[key]
  const merged = { ...shorthand, ...field } as Field
  const output = (await formIn(scope, {
    // Asking one thing: Escape is fine, and so is clicking away.
    dismissible: true,
    ...rest,
    fields: { value: merged },
  })) as { value: unknown } | null
  return output === null ? null : (output.value as FieldValue<F>)
}

/** "Step 2 of 3" plus a segmented bar. */
function progress(current: number, total: number, template: string): (slot: HTMLElement) => void {
  return (slot) => {
    const label = document.createElement('span')
    label.textContent = format(template, { current: current + 1, total })
    const bar = document.createElement('span')
    bar.className = 'la-progress'
    bar.setAttribute('aria-hidden', 'true')
    for (let index = 0; index < total; index++) {
      const segment = document.createElement('span')
      if (index <= current) segment.dataset.laDone = ''
      bar.append(segment)
    }
    slot.append(bar, label)
  }
}

export async function stepsIn<
  const S extends readonly StepOptions<Fields, StandardSchemaV1 | undefined>[],
>(scope: Scope, list: S, options: StepsOptions = {}): Promise<StepsOutput<S> | null> {
  if (list.length === 0) return [] as unknown as StepsOutput<S>
  adoptStyles(scope, 'form', formCss)
  const text = messages(scope)
  const total = list.length
  const saved: Record<string, unknown>[] = list.map(() => ({}))
  const outputs: unknown[] = []
  let index = 0
  let runtimes: FieldRuntime[] = []

  const view = (at: number): Partial<DialogOptions<{ value: unknown }>> => {
    const step = list[at] as StepOptions
    const last = at === total - 1
    return {
      title: step.title,
      description: step.description,
      icon: step.icon,
      tone: step.tone,
      eyebrow: progress(at, total, text.step),
      body: fieldsBody(scope, step, saved[at], (mounted) => {
        runtimes = mounted
      }),
      confirm: step.confirm ?? (last ? (options.confirm ?? text.confirm) : text.next),
      deny: at > 0 ? text.back : false,
    }
  }

  const go = (to: number, direction: 1 | -1): void => {
    saved[index] = readAll(runtimes)
    index = to
    handle.update(view(to))
    const surface = handle.element?.querySelector<HTMLElement>('.la-surface')
    if (!surface || prefersReducedMotion()) return
    for (const part of surface.querySelectorAll<HTMLElement>('.la-content, .la-body')) {
      part.animate(
        { transform: [`translateX(${direction * 24}px)`, 'none'], opacity: [0, 1] },
        { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      )
    }
  }

  const handle = openDialog<{ value: unknown }>(scope, {
    cancel: text.cancel,
    dismissible: { outside: false },
    ...options,
    ...view(0),
    onConfirm: async () => {
      const outcome = verdict(await collect(runtimes, list[index] as StepOptions))
      if (!outcome) return false
      outputs[index] = outcome.value
      if (index < total - 1) {
        go(index + 1, 1)
        return false
      }
      return { value: outputs.slice() }
    },
    onDeny: () => {
      if (index > 0) go(index - 1, -1)
      return false
    },
  })
  const result = await handle.result
  return result.status === 'confirmed' ? (result.value.value as StepsOutput<S>) : null
}
