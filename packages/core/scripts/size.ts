// What an app actually pays: each scenario imports only what it uses, and is bundled the way
// an app bundler would (tree-shaken, minified), CSS included since it ships inside the JS.
// Run after `pnpm build`: node scripts/size.ts  (exits non-zero when over budget)
import { gzipSync } from 'node:zlib'
import { build, type Rollup } from 'vite'

/**
 * Gzipped ceilings in kB: today's measured size plus a little headroom, so growth is a
 * deliberate, reviewed change. (The plan's first goal of ≤ 5 kB per feature and ≤ 12 kB
 * overall was not met once forms, sheets and the toast stack landed.)
 */
const SCENARIOS: Record<string, { code: string; budget: number }> = {
  'confirm()': { code: `import { confirm } from 'lovely-alert'; confirm('x')`, budget: 9.25 },
  'toast()': { code: `import { toast } from 'lovely-alert'; toast('x')`, budget: 8.25 },
  'form() + prompt() + steps()': {
    code: `import { form, prompt, steps } from 'lovely-alert'; form({ fields: {} }); prompt('x'); steps([])`,
    budget: 13.25,
  },
  'everything in the main entry': { code: `export * from 'lovely-alert'`, budget: 18.5 },
  'inputs (otp, rating, tags)': {
    code: `export * from 'lovely-alert/inputs'`,
    budget: 3.6,
  },
}

const dist = new URL('../dist/', import.meta.url)
let failed = false

for (const [name, { code, budget }] of Object.entries(SCENARIOS)) {
  const output = (await build({
    logLevel: 'silent',
    configFile: false,
    build: {
      write: false,
      minify: true,
      target: 'es2023',
      lib: { entry: 'virtual:scenario', formats: ['es'], fileName: 'scenario' },
      rollupOptions: { external: [] },
    },
    resolve: {
      alias: {
        // Measure the published files, not the sources.
        'lovely-alert/inputs': new URL('inputs.js', dist).pathname.replace(/^\/(\w:)/, '$1'),
        'lovely-alert': new URL('index.js', dist).pathname.replace(/^\/(\w:)/, '$1'),
      },
    },
    plugins: [
      {
        name: 'scenario',
        // Library mode turns the entry into an absolute path first, so match the tail.
        resolveId: (id) => (id.endsWith('virtual:scenario') ? '\0scenario' : undefined),
        load: (id) => (id === '\0scenario' ? code : undefined),
      },
    ],
  })) as Rollup.RollupOutput[]
  const chunks = output.flatMap((result) => result.output)
  const bytes = chunks.reduce(
    (sum, chunk) => sum + gzipSync(chunk.type === 'chunk' ? chunk.code : chunk.source).length,
    0,
  )
  const kb = bytes / 1024
  const ok = kb <= budget
  if (!ok) failed = true
  console.log(`${ok ? '✓' : '✗'} ${name.padEnd(30)} ${kb.toFixed(2)} kB gzip (budget ${budget} kB)`)
}

if (failed) {
  console.error('\nsize check FAILED')
  process.exit(1)
}
