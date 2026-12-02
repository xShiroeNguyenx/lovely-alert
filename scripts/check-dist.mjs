#!/usr/bin/env node
/**
 * Post-build smoke test of the published core files, in Node (no DOM):
 *  - every entry imports and exposes its API,
 *  - nothing touches the DOM at import time, and opening without a DOM resolves,
 *  - VERSION matches package.json,
 *  - the files package.json points at exist.
 * Size budgets live in packages/core/scripts/size.ts (run by `pnpm check:dist` too).
 * Run AFTER `pnpm build`. Exits non-zero on any failure.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const core = join(root, 'packages', 'core')
const pkg = JSON.parse(readFileSync(join(core, 'package.json'), 'utf8'))
let failed = false
const fail = (message) => {
  console.error(`✗ ${message}`)
  failed = true
}

// Every path in "exports" must exist.
const targets = Object.values(pkg.exports).flatMap((target) =>
  typeof target === 'string' ? [target] : Object.values(target),
)
for (const target of targets) {
  if (target === './package.json') continue
  if (!existsSync(join(core, target))) fail(`exports points at a missing file: ${target}`)
}

const load = (file) => import(pathToFileURL(join(core, 'dist', file)).href)
const expect = (mod, name, names) => {
  const missing = names.filter((key) => typeof mod[key] !== 'function')
  if (missing.length) fail(`${name}: missing exports ${missing.join(', ')}`)
}

try {
  const main = await load('index.js')
  expect(main, 'lovely-alert', [
    'alert',
    'confirm',
    'dialog',
    'toast',
    'form',
    'prompt',
    'steps',
    'createLovely',
    'configure',
    'defineTheme',
    'themeCss',
  ])
  expect(await load('inputs.js'), 'lovely-alert/inputs', ['otp', 'rating', 'tags'])
  expect(await load('effects.js'), 'lovely-alert/effects', ['confetti', 'chime'])
  // The elements entry registers custom elements on import; without a DOM it must not throw.
  expect(await load('elements.js'), 'lovely-alert/elements', ['defineElements'])

  if (main.VERSION !== pkg.version) {
    fail(`VERSION ${main.VERSION} does not match package.json ${pkg.version}`)
  }
  const result = await main.dialog({ title: 'ssr' }).result
  if (result?.reason !== 'unavailable')
    fail('dialog() without a DOM did not resolve as unavailable')
  main.toast('ssr').dismiss()
} catch (error) {
  fail(`import smoke threw: ${error?.stack ?? error}`)
}

if (failed) {
  console.error('\ndist check FAILED')
  process.exit(1)
}
console.log(`✓ every entry imports in Node, server-safe, VERSION ${pkg.version}`)
