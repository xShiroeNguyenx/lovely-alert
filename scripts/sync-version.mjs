#!/usr/bin/env node
/**
 * Write the core package.json version into packages/core/src/version.ts, so the bundle's
 * `VERSION` export is right after a bump. Runs as part of `pnpm run version-packages`.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkgPath = join(root, 'packages', 'core', 'package.json')
const versionFile = join(root, 'packages', 'core', 'src', 'version.ts')

const { version } = JSON.parse(readFileSync(pkgPath, 'utf8'))
const contents = `// Kept in sync with package.json by scripts/sync-version.mjs.
export const VERSION = '${version}'
`

const current = readFileSync(versionFile, 'utf8')
if (current === contents) {
  console.log(`version.ts already at ${version}`)
} else {
  writeFileSync(versionFile, contents)
  console.log(`version.ts → ${version}`)
}
