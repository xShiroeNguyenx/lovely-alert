// Unit tests for the pure helpers. Run with Node's own runner (type stripping, no build):
//   node --test test/
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  codeFromHash,
  decodeShare,
  describeError,
  encodeShare,
  forFramework,
  parseSnippet,
} from '../src/lib/code.ts'
import { joinBase, normalizeBase, rewriteHref } from '../src/lib/paths.ts'
import { previewStyle, STARTER, toTokens } from '../src/lib/theme-builder.ts'

test('normalizeBase and joinBase', () => {
  assert.equal(normalizeBase(undefined), '/')
  assert.equal(normalizeBase('/'), '/')
  assert.equal(normalizeBase('lovely-alert'), '/lovely-alert/')
  assert.equal(normalizeBase('/lovely-alert/'), '/lovely-alert/')
  assert.equal(joinBase('/lovely-alert/', '/docs/'), '/lovely-alert/docs/')
  assert.equal(joinBase('/', 'docs/'), '/docs/')
  assert.equal(joinBase('/x', ''), '/x/')
})

test('rewriteHref', () => {
  const base = '/lovely-alert/'
  assert.equal(rewriteHref('/docs/theming/', base), '/lovely-alert/docs/theming/')
  assert.equal(rewriteHref('/lovely-alert/docs/', base), '/lovely-alert/docs/')
  assert.equal(rewriteHref('https://example.com/', base), 'https://example.com/')
  assert.equal(rewriteHref('#results', base), '#results')
  assert.equal(rewriteHref('//cdn.example.com/x.js', base), '//cdn.example.com/x.js')
  assert.equal(
    rewriteHref('packages/react/README.md', base),
    '/lovely-alert/docs/frameworks/react/',
  )
  assert.equal(rewriteHref('../../MIGRATION.md#calls', '/'), '/docs/migration/#calls')
  assert.equal(rewriteHref('other.md', base), 'other.md')
})

test('forFramework swaps only the main import', () => {
  const code = "import { form } from 'lovely-alert'\nimport { otp } from 'lovely-alert/inputs'\n"
  assert.equal(forFramework(code, 'vanilla'), code)
  assert.equal(
    forFramework(code, 'react'),
    "import { form } from '@lovely-alert/react'\nimport { otp } from 'lovely-alert/inputs'\n",
  )
  assert.match(forFramework('import { a } from "lovely-alert"', 'vue'), /"@lovely-alert\/vue"/)
})

test('parseSnippet collects bindings and keeps line numbers', () => {
  const code = [
    "import { confirm, toast as t, type Tone } from 'lovely-alert'",
    "import vi from 'lovely-alert/locales/vi'",
    "import * as fx from 'lovely-alert/effects'",
    "import 'lovely-alert/elements'",
    "import type { LovelyDialogElement } from 'lovely-alert/elements'",
    'import {',
    '  otp,',
    "} from 'lovely-alert/inputs'",
    'await confirm("x")',
  ].join('\n')
  const { body, imports } = parseSnippet(code)
  assert.equal(body.split('\n').length, code.split('\n').length)
  assert.equal(body.trim(), 'await confirm("x")')
  assert.deepEqual(imports, [
    {
      source: 'lovely-alert',
      bindings: [
        { imported: 'confirm', local: 'confirm' },
        { imported: 'toast', local: 't' },
      ],
    },
    { source: 'lovely-alert/locales/vi', bindings: [{ imported: 'default', local: 'vi' }] },
    { source: 'lovely-alert/effects', bindings: [{ imported: '*', local: 'fx' }] },
    { source: 'lovely-alert/elements', bindings: [] },
    { source: 'lovely-alert/elements', bindings: [] },
    { source: 'lovely-alert/inputs', bindings: [{ imported: 'otp', local: 'otp' }] },
  ])
})

test('share links round-trip unicode and reject garbage', () => {
  const code = "await alert('Xin chào ✨')\n// a/b+c"
  const encoded = encodeShare(code)
  assert.match(encoded, /^[A-Za-z0-9_-]+$/)
  assert.equal(decodeShare(encoded), code)
  assert.equal(codeFromHash(`#code=${encoded}`), code)
  assert.equal(codeFromHash('#other=1'), null)
  assert.equal(decodeShare('%%%'), null)
})

test('describeError', () => {
  assert.equal(describeError(new TypeError('nope')), 'TypeError: nope')
  assert.equal(describeError('plain'), 'Thrown: plain')
  assert.equal(describeError({ a: 1 }), 'Thrown: {"a":1}')
})

test('toTokens keeps only edited tokens and pairs', () => {
  assert.deepEqual(toTokens({ colors: {}, sizes: {} }), {})
  assert.deepEqual(toTokens(STARTER), {
    accent: { light: '#6d28d9', dark: '#c4b5fd' },
    onAccent: { light: '#ffffff', dark: '#1e1033' },
    radius: '20px',
  })
  assert.deepEqual(
    toTokens({
      colors: { danger: { light: '#ff0000', dark: '#ff0000' } },
      sizes: { width: 30 },
      font: 'serif',
    }),
    { danger: '#ff0000', width: '30rem', font: 'serif' },
  )
  assert.deepEqual(
    previewStyle({ radiusControl: '8px', accent: { light: '#000', dark: '#fff' } }),
    {
      '--la-radius-control': '8px',
      '--la-accent': 'light-dark(#000, #fff)',
    },
  )
})

test('contrast helpers lift low-contrast colours', async () => {
  const { contrast, ensureContrast, parseColor } = await import('../src/lib/contrast.ts')
  assert.deepEqual(parseColor('rgb(238, 68, 0)'), [238, 68, 0])
  assert.deepEqual(parseColor('#fff'), [255, 255, 255])
  assert.equal(parseColor('oklch(1 0 0)'), null)
  const white = [255, 255, 255] as const
  const orange = [238, 68, 0] as const
  assert.ok(contrast(orange, white) < 4.5)
  const fixed = ensureContrast(orange, white)
  assert.ok(contrast(fixed, white) >= 4.5)
  const black = [0, 0, 0] as const
  assert.equal(ensureContrast(black, white), black, 'already enough: unchanged')
  const dark = [40, 44, 52] as const
  assert.ok(contrast(ensureContrast([125, 135, 153], dark), dark) >= 4.5)
})
