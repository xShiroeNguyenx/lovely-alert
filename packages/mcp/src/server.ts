import {
  BUILTIN_SKINS,
  type CatalogEntry,
  categories,
  didYouMean,
  getExample,
  listExamples,
  type OptionDoc,
  type ReferenceTopic,
  referenceMarkdown,
  searchExamples,
  sectionMarkdown,
  sections,
  TOPIC_IDS,
  topics,
  type ValidationResult,
  validateOptions,
} from '@lovely-alert/catalog'
import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from '@modelcontextprotocol/ext-apps/server'
import { type CallToolResult, McpServer } from '@modelcontextprotocol/server'
import { type ThemeTokens, themeCss } from 'lovely-alert'
import * as z from 'zod'
import { catalogExamples, forFramework, loadCatalog } from './data.js'
import {
  FIELD_TYPES,
  FRAMEWORKS,
  GENERATE_KINDS,
  type GenerateSpec,
  generateCode,
} from './generate.js'
import { migrateFrom0x } from './migrate.js'
import { PREVIEW_URI, previewHtml } from './preview.js'
import { VERSION } from './version.js'

// Schemas -----------------------------------------------------------------------------------------

const TONE = z.enum(['neutral', 'success', 'danger', 'warning', 'info', 'question'])
const FRAMEWORK = z.enum(FRAMEWORKS)
const CATEGORY = z.enum(categories.map((category) => category.id) as [string, ...string[]])
const TOPIC = z.enum(['all', ...TOPIC_IDS] as [string, ...string[]])
const VALIDATION_KIND = z.enum(['dialog', 'toast', 'form', 'prompt', 'config', 'theme'])
const text = (max: number) => z.string().max(max)

const fieldSchema = z.object({
  name: z.string().min(1).max(64).describe('Key of the value in the result'),
  type: z
    .enum(FIELD_TYPES)
    .optional()
    .describe('Field type; otp, rating and tags come from lovely-alert/inputs. Default: text'),
  label: text(200).optional(),
  hint: text(500).optional(),
  placeholder: text(200).optional(),
  required: z.boolean().optional(),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
  options: z
    .array(z.union([text(200), z.object({ value: text(200), label: text(200) })]))
    .max(100)
    .optional()
    .describe('Choices for select and radio fields'),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  minLength: z.number().int().min(0).optional(),
  maxLength: z.number().int().min(0).optional(),
  rows: z.number().int().min(1).max(50).optional(),
  length: z.number().int().min(1).max(12).optional().describe('otp(): number of characters'),
})

const specSchema = z.object({
  kind: z.enum(GENERATE_KINDS).describe('What to generate'),
  framework: FRAMEWORK.default('vanilla').describe(
    'vanilla (plain JS) or a component for React, Vue or Svelte',
  ),
  title: text(500).describe(
    'Title of the dialog, or the toast message (the loading message for toast-promise)',
  ),
  description: text(2000)
    .optional()
    .describe('Text under the title (the success message for toast-promise)'),
  tone: TONE.optional(),
  confirmLabel: text(100).optional(),
  cancelLabel: text(100).optional(),
  denyLabel: text(100).optional(),
  presentation: z.enum(['auto', 'dialog', 'sheet']).optional(),
  timer: z
    .number()
    .int()
    .min(0)
    .max(600_000)
    .optional()
    .describe('Dialogs: auto-dismiss after ms. Toasts: duration in ms'),
  async: z
    .boolean()
    .optional()
    .describe('Add an async onConfirm (dialog, confirm) or onSubmit (form) stub'),
  dismissible: z.boolean().optional(),
  fields: z
    .array(fieldSchema)
    .max(30)
    .optional()
    .describe('form, prompt (first field) and single-step steps'),
  steps: z
    .array(
      z.object({
        title: text(500),
        description: text(2000).optional(),
        fields: z.array(fieldSchema).max(30),
      }),
    )
    .max(10)
    .optional(),
  position: z
    .enum(['top-start', 'top-center', 'top-end', 'bottom-start', 'bottom-center', 'bottom-end'])
    .optional(),
  actionLabel: text(100).optional().describe('Toasts: label of an action button'),
  skin: z
    .string()
    .regex(/^[a-z][a-z0-9-]{0,31}$/)
    .optional(),
  theme: z.enum(['auto', 'light', 'dark', 'inherit']).optional(),
})

const exampleSummary = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  tags: z.array(z.string()),
})
const exampleFull = exampleSummary.extend({ code: z.string(), imports: z.array(z.string()) })

const issueSchema = z.object({
  path: z.string(),
  severity: z.enum(['error', 'warning']),
  message: z.string(),
  suggestion: z.string().optional(),
})

const generatedSchema = z.object({
  code: z.string(),
  language: z.enum(['js', 'tsx', 'vue', 'svelte']),
  framework: FRAMEWORK,
  imports: z.array(z.string()),
  notes: z.array(z.string()),
  preview: z.object({ call: z.string(), args: z.array(z.unknown()) }),
})

const optionSchema = z.object({
  name: z.string(),
  type: z.string(),
  description: z.string(),
  default: z.string().optional(),
  required: z.boolean(),
})

const topicSchema = z.object({
  id: z.string(),
  title: z.string(),
  functions: z.array(
    z.object({
      name: z.string(),
      signature: z.string(),
      description: z.string(),
      from: z.string(),
    }),
  ),
  sections: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      options: z.array(optionSchema),
    }),
  ),
})

// Helpers -----------------------------------------------------------------------------------------

function reply<T extends Record<string, unknown>>(data: T, textContent: string): CallToolResult {
  return { content: [{ type: 'text', text: textContent }], structuredContent: data }
}

function fail(message: string): CallToolResult {
  return { content: [{ type: 'text', text: message }], isError: true }
}

const summary = ({ id, title, description, category, tags }: CatalogEntry) => ({
  id,
  title,
  description,
  category,
  tags: [...tags],
})

const fence = (code: string, language = 'ts'): string =>
  `\`\`\`${language}\n${code.trimEnd()}\n\`\`\``

function topicJson(topic: ReferenceTopic) {
  return {
    id: topic.id,
    title: topic.title,
    functions: topic.functions.map((doc) => ({ ...doc })),
    sections: topic.sections.map((section) => ({
      id: section.id,
      title: section.title,
      description: section.description,
      options: Object.entries(section.options).map(([name, doc]: [string, OptionDoc]) => ({
        name,
        type: doc.type,
        description: doc.description,
        ...(doc.default ? { default: doc.default } : {}),
        required: doc.required ?? false,
      })),
    })),
  }
}

function issuesText(result: ValidationResult, what: string): string {
  if (result.issues.length === 0) return `The ${what} options are valid.`
  const lines = result.issues.map(
    (issue) =>
      `- ${issue.severity === 'error' ? 'Error' : 'Warning'} at \`${issue.path || '(root)'}\`: ${issue.message}`,
  )
  return `${result.valid ? 'Valid, with warnings' : 'Invalid'} ${what} options:\n${lines.join('\n')}`
}

function generatedText(spec: GenerateSpec, generated: ReturnType<typeof generateCode>): string {
  const notes = generated.notes.length
    ? `\n\nNotes:\n${generated.notes.map((note) => `- ${note}`).join('\n')}`
    : ''
  return `${spec.kind} (${generated.framework}):\n\n${fence(generated.code, generated.language)}${notes}`
}

// Static documents --------------------------------------------------------------------------------

const OVERVIEW = `# LovelyAlert

Platform-native dialogs, toasts and bottom sheets with spring motion: built on <dialog> and the
top layer, accessible by default, themeable with tokens, framework-free.

\`\`\`sh
npm install lovely-alert@next
\`\`\`

\`\`\`ts
import { alert, confirm, dialog, form, prompt, steps, toast } from 'lovely-alert'

await alert('Saved', 'Your profile is up to date.')
if (await confirm({ title: 'Delete project?', tone: 'danger', confirm: 'Delete' })) toast.success('Deleted')
const name = await prompt({ title: 'Rename', value: 'Q3 roadmap', required: true })
const values = await form({ title: 'Invite', fields: { email: { type: 'email', required: true } } })
toast.promise(save(), { loading: 'Saving…', success: 'Saved', error: 'Could not save' })
\`\`\`

- Strings are always text. Markup is opt-in: html() (sanitized), trusted() (as-is) or a render function.
- dialog() returns a handle: \`await handle.result\` → { status: 'confirmed' | 'denied' | 'dismissed' }, handle.update(), handle.dismiss().
- onConfirm can be async (loading state), return false to stay open, or throw to show an error in place.
- Several dialogs: \`stacking: 'stack' | 'queue' | 'replace'\`. Narrow screens get a bottom sheet (\`presentation\`).
- Subpaths: lovely-alert/inputs (otp, rating, tags), lovely-alert/effects (confetti, chime),
  lovely-alert/elements (<lovely-dialog>), lovely-alert/locales/vi, lovely-alert/styles.css.
- CDN: one <script> with dist/lovely-alert.iife.js gives \`window.LovelyAlert\`.
- Frameworks: @lovely-alert/react, @lovely-alert/vue and @lovely-alert/svelte re-export the same imperative API.
- Theming: defineTheme({ accent, radius, … }), named skins (glass, minimal or your own), configure({ theme: 'dark' }).
- Isolation: createLovely(config) gives an instance with its own config and dialog stack.

Tools on this server: list_examples, get_example, search_examples, get_api_reference,
validate_options, generate_code, customize_theme, migrate_from_0x, preview_alert.
`

function themesMarkdown(): string {
  return `# Themes

Built-in skins: ${BUILTIN_SKINS.map((skin) => `\`${skin}\``).join(', ')}. Pick one with
\`configure({ skin })\`, per dialog with \`dialog({ skin })\`, or define your own named theme:

\`\`\`ts
import { configure, defineTheme } from 'lovely-alert'

defineTheme({ accent: { light: '#6d28d9', dark: '#a78bfa' }, radius: '20px' }) // every overlay
defineTheme({ accent: '#0f766e' }, { name: 'teal' }) // only where skin is 'teal'
configure({ skin: 'teal', theme: 'dark' })
\`\`\`

Colour schemes (\`theme\`): auto (follows the OS), light, dark, inherit (the page's color-scheme).

${sectionMarkdown(sections.theme)}`
}

const INSTRUCTIONS = `LovelyAlert is a dialog/toast/form library (npm: lovely-alert). Use search_examples or
list_examples + get_example for working snippets, get_api_reference for every option,
validate_options before suggesting an options object, generate_code for new code (vanilla, React,
Vue or Svelte), customize_theme for CSS from tokens, and migrate_from_0x for old \`la.*\` code.
preview_alert renders a live preview in hosts that support MCP Apps.`

// Server ------------------------------------------------------------------------------------------

/** A fully registered LovelyAlert MCP server. Cheap to create (one per HTTP request is fine). */
export function createServer(): McpServer {
  const server = new McpServer(
    { name: 'lovely-alert', title: 'LovelyAlert', version: VERSION },
    { instructions: INSTRUCTIONS },
  )
  const readOnly = { readOnlyHint: true, openWorldHint: false } as const

  server.registerTool(
    'list_examples',
    {
      title: 'List examples',
      description: 'List the LovelyAlert example catalog, optionally for one category.',
      inputSchema: z.object({ category: CATEGORY.optional().describe('Only this category') }),
      outputSchema: z.object({
        examples: z.array(exampleSummary),
        categories: z.array(
          z.object({
            id: z.string(),
            title: z.string(),
            description: z.string(),
            count: z.number(),
          }),
        ),
      }),
      annotations: readOnly,
    },
    ({ category }) => {
      const all = catalogExamples()
      const list = listExamples(all, category as never).map(summary)
      const counts = categories.map((entry) => ({
        ...entry,
        count: all.filter((example) => example.category === entry.id).length,
      }))
      const lines = list.map(
        (example) =>
          `- \`${example.id}\` (${example.category}): ${example.title}. ${example.description}`,
      )
      return reply(
        { examples: list, categories: counts },
        `${list.length} examples:\n${lines.join('\n')}`,
      )
    },
  )

  server.registerTool(
    'get_example',
    {
      title: 'Get an example',
      description:
        'Get one example with its full, runnable snippet. Pass a framework to get the import for @lovely-alert/react, vue or svelte.',
      inputSchema: z.object({ id: z.string().max(100), framework: FRAMEWORK.default('vanilla') }),
      outputSchema: z.object({ example: exampleFull, framework: FRAMEWORK }),
      annotations: readOnly,
    },
    ({ id, framework }) => {
      const all = catalogExamples()
      const example = getExample(all, id)
      if (!example) {
        const suggestion = didYouMean(
          id,
          all.map((entry) => entry.id),
        )
        return fail(
          `No example "${id}".${suggestion ? ` Did you mean "${suggestion}"?` : ''} Use list_examples or search_examples.`,
        )
      }
      const code = forFramework(example.code, framework)
      const imports = example.imports.map((specifier) =>
        specifier === 'lovely-alert' && framework !== 'vanilla'
          ? `@lovely-alert/${framework}`
          : specifier,
      )
      return reply(
        { example: { ...summary(example), code, imports }, framework },
        `# ${example.title}\n\n${example.description}\n\n${fence(code)}`,
      )
    },
  )

  server.registerTool(
    'search_examples',
    {
      title: 'Search examples',
      description:
        'Find examples by free text (title, tags, description, id and code are searched; best match first).',
      inputSchema: z.object({
        query: z.string().min(1).max(200),
        limit: z.number().int().min(1).max(20).default(5),
      }),
      outputSchema: z.object({ results: z.array(exampleFull.extend({ score: z.number() })) }),
      annotations: readOnly,
    },
    ({ query, limit }) => {
      const hits = searchExamples(catalogExamples(), query, limit)
      const results = hits.map(({ example, score }) => ({
        ...summary(example),
        code: example.code,
        imports: example.imports,
        score,
      }))
      if (results.length === 0) {
        return reply(
          { results },
          `No example matches "${query}". Try list_examples for the categories.`,
        )
      }
      const textContent = results
        .map(
          (result) =>
            `## ${result.title} (\`${result.id}\`)\n\n${result.description}\n\n${fence(result.code)}`,
        )
        .join('\n\n')
      return reply({ results }, textContent)
    },
  )

  server.registerTool(
    'get_api_reference',
    {
      title: 'API reference',
      description:
        'Functions and every option (type, default, description) for a topic, or all topics.',
      inputSchema: z.object({ topic: TOPIC.default('all') }),
      outputSchema: z.object({
        topic: z.string(),
        topics: z.array(topicSchema),
        markdown: z.string(),
      }),
      annotations: readOnly,
    },
    ({ topic }) => {
      const ids = topic === 'all' ? TOPIC_IDS : [topic as (typeof TOPIC_IDS)[number]]
      const markdown = referenceMarkdown(topic as never)
      return reply({ topic, topics: ids.map((id) => topicJson(topics[id])), markdown }, markdown)
    },
  )

  server.registerTool(
    'validate_options',
    {
      title: 'Validate options',
      description:
        'Deep-check an options object (as JSON) for dialog(), toast(), form(), prompt(), configure() or defineTheme(). Reports unknown keys with did-you-mean suggestions, wrong types and bad values, down to nested fields.',
      inputSchema: z.object({
        kind: VALIDATION_KIND,
        options: z.record(z.string(), z.unknown()).describe('The options object, as JSON'),
      }),
      outputSchema: z.object({
        kind: z.string(),
        valid: z.boolean(),
        issues: z.array(issueSchema),
      }),
      annotations: readOnly,
    },
    ({ kind, options }) => {
      const result = validateOptions(kind, options)
      return reply({ kind, ...result }, issuesText(result, kind))
    },
  )

  server.registerTool(
    'generate_code',
    {
      title: 'Generate code',
      description:
        'Generate LovelyAlert code for an alert, confirm, dialog, prompt, form, steps, toast or toast.promise, in plain JavaScript or as a React, Vue or Svelte component. Deterministic.',
      inputSchema: specSchema,
      outputSchema: generatedSchema,
      annotations: readOnly,
    },
    (spec) => {
      const generated = generateCode(spec as GenerateSpec)
      return reply({ ...generated }, generatedText(spec as GenerateSpec, generated))
    },
  )

  server.registerTool(
    'customize_theme',
    {
      title: 'Customize theme',
      description:
        'Turn theme tokens (accent, surface, radius…; a value may be { light, dark }) into the CSS LovelyAlert uses. With a name, the theme applies where skin matches.',
      inputSchema: z.object({
        tokens: z.record(
          z.string(),
          z.union([
            z.string().max(200),
            z.object({ light: z.string().max(200), dark: z.string().max(200) }),
          ]),
        ),
        name: z
          .string()
          .max(32)
          .optional()
          .describe('Skin name: lowercase letters, digits and dashes'),
      }),
      outputSchema: z.object({ css: z.string(), name: z.string().optional(), usage: z.string() }),
      annotations: readOnly,
    },
    ({ tokens, name }) => {
      const result = validateOptions('theme', tokens)
      if (!result.valid) return fail(issuesText(result, 'theme'))
      let css: string
      try {
        css = themeCss(tokens as ThemeTokens, name ? { name } : {})
      } catch (error) {
        return fail(error instanceof Error ? error.message : String(error))
      }
      const call = `defineTheme(${JSON.stringify(tokens)}${name ? `, { name: '${name}' }` : ''})`
      const usage = name
        ? `Load the CSS (or call ${call} at startup), then use configure({ skin: '${name}' }) or dialog({ skin: '${name}' }).`
        : `Load the CSS after lovely-alert's styles, or call ${call} at startup.`
      return reply({ css, ...(name ? { name } : {}), usage }, `${fence(css, 'css')}\n\n${usage}`)
    },
  )

  server.registerTool(
    'migrate_from_0x',
    {
      title: 'Migrate from 0.x',
      description:
        'Convert LovelyAlert 0.x code (la.fire/open/success/error/confirm/prompt/toast.*/build()/chain/mixin/theme/locale) to the 1.0 API, with notes for what needs a manual change.',
      inputSchema: z.object({ code: z.string().min(1).max(200_000) }),
      outputSchema: z.object({
        code: z.string(),
        changes: z.array(z.string()),
        notes: z.array(z.string()),
      }),
      annotations: readOnly,
    },
    ({ code }) => {
      const migration = migrateFrom0x(code)
      const notes = migration.notes.length
        ? `\n\nNotes:\n${migration.notes.map((note) => `- ${note}`).join('\n')}`
        : ''
      return reply({ ...migration }, `${fence(migration.code)}${notes}`)
    },
  )

  registerAppTool(
    server,
    'preview_alert',
    {
      title: 'Preview a dialog or toast',
      description:
        'Show a live preview of a dialog, form or toast in the chat (hosts with MCP Apps), and return the code for it. Takes the same input as generate_code.',
      inputSchema: specSchema,
      outputSchema: generatedSchema,
      annotations: readOnly,
      _meta: { ui: { resourceUri: PREVIEW_URI } },
    },
    (spec) => {
      const generated = generateCode(spec as GenerateSpec)
      return reply({ ...generated }, generatedText(spec as GenerateSpec, generated))
    },
  )

  registerAppResource(
    server,
    'LovelyAlert preview',
    PREVIEW_URI,
    {
      description: 'Live preview of the dialog or toast from preview_alert.',
      mimeType: RESOURCE_MIME_TYPE,
    },
    () => ({
      contents: [{ uri: PREVIEW_URI, mimeType: RESOURCE_MIME_TYPE, text: previewHtml(VERSION) }],
    }),
  )

  const document = (
    name: string,
    uri: string,
    title: string,
    mimeType: string,
    read: () => string,
  ) =>
    server.registerResource(name, uri, { title, mimeType }, () => ({
      contents: [{ uri, mimeType, text: read() }],
    }))
  document(
    'overview',
    'lovely-alert://docs/overview',
    'LovelyAlert overview',
    'text/markdown',
    () => OVERVIEW,
  )
  document('reference', 'lovely-alert://reference', 'API reference', 'text/markdown', () =>
    referenceMarkdown('all'),
  )
  document('catalog', 'lovely-alert://catalog', 'Example catalog (JSON)', 'application/json', () =>
    JSON.stringify(loadCatalog()),
  )
  document(
    'themes',
    'lovely-alert://themes',
    'Skins and theme tokens',
    'text/markdown',
    themesMarkdown,
  )

  server.registerPrompt(
    'confirm-destructive-action',
    {
      title: 'Confirm a destructive action',
      description:
        'Write a confirmation dialog for something that cannot be undone, the LovelyAlert way.',
      argsSchema: z.object({
        action: z.string().describe('What happens, e.g. "delete the project"'),
        target: z.string().optional().describe('What it happens to, e.g. "Q3 roadmap"'),
        framework: z.string().optional().describe('vanilla, react, vue or svelte'),
      }),
    },
    ({ action, target, framework }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Write a LovelyAlert 1.0 confirmation for: ${action}${target ? ` (${target})` : ''}.
Framework: ${framework ?? 'vanilla'}.

Guidelines:
- Use confirm() with tone: 'danger'; the title is a question naming the object ("Delete Q3 roadmap?").
- The description says what is lost and that it cannot be undone.
- The confirm label is the verb ("Delete"), not "OK"/"Yes"; the cancel label is "Cancel" or "Keep it".
- If the work is async, use dialog({ onConfirm: async () => … }) so the button shows progress and errors show in place.
- After success, show toast.success(…), optionally with an Undo action.
Call generate_code (kind "confirm" or "dialog", tone "danger") for the code, and validate_options to check any options you add by hand.`,
          },
        },
      ],
    }),
  )

  server.registerPrompt(
    'form-from-description',
    {
      title: 'Form from a description',
      description: 'Turn a plain-language description of a form into LovelyAlert form() code.',
      argsSchema: z.object({
        description: z
          .string()
          .describe('What the form collects, e.g. "invite a teammate: email and role"'),
        framework: z.string().optional().describe('vanilla, react, vue or svelte'),
      }),
    },
    ({ description, framework }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Build a LovelyAlert 1.0 form for: ${description}
Framework: ${framework ?? 'vanilla'}.

Steps:
1. Pick the fields. Built-in types: text, email, password, url, tel, search, date, time, datetime-local, month, week, color, textarea, number, range, select, radio, checkbox, switch. From lovely-alert/inputs: otp, rating, tags.
2. Mark required fields, add labels, placeholders and hints; use select/radio with options for fixed choices.
3. More than ~6 fields, or a natural sequence? Use steps() instead of form().
4. Call generate_code with kind "form" (or "steps") and the fields, then validate_options (kind "form") on anything you change by hand.
5. Mention schema (Zod/Valibot via Standard Schema) or validate() for cross-field rules if the description implies them.`,
          },
        },
      ],
    }),
  )

  server.registerPrompt(
    'migrate-0x-code',
    {
      title: 'Migrate 0.x code',
      description: 'Upgrade code that uses the LovelyAlert 0.x `la` API to 1.0.',
      argsSchema: z.object({ code: z.string().describe('The 0.x code') }),
    },
    ({ code }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Upgrade this LovelyAlert 0.x code to 1.0. First call migrate_from_0x with it, then apply the notes by hand (result shapes changed: dialog(…).result is { status }, toast() returns a handle). Keep behaviour the same.\n\n${fence(code)}`,
          },
        },
      ],
    }),
  )

  return server
}
