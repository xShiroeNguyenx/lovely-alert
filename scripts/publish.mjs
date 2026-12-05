#!/usr/bin/env node
/**
 * Publish every public package with npm trusted publishing (OIDC), no token.
 *
 *   node scripts/publish.mjs --tag next|latest [--dry-run]
 *
 * pnpm packs each package (that is what turns `workspace:*` into real versions), then the
 * npm CLI publishes the tarball: npm >= 11.5.1 does the OIDC exchange and adds provenance on
 * its own. Versions already on the registry are skipped, so re-running a release is safe.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// Dependencies before dependents, so nobody installs a version whose dependency is missing.
const PACKAGES = [
  'packages/core',
  'shared/catalog',
  'packages/react',
  'packages/vue',
  'packages/svelte',
  'packages/mcp',
]

const args = process.argv.slice(2)
const tagIndex = args.indexOf('--tag')
const tag = tagIndex === -1 ? undefined : args[tagIndex + 1]
const dryRun = args.includes('--dry-run')
if (tag !== 'next' && tag !== 'latest') {
  console.error('usage: node scripts/publish.mjs --tag next|latest [--dry-run]')
  process.exit(2)
}

/** Run a command without a shell on Linux; Windows needs one to start npm.cmd / pnpm.cmd. */
function run(command, commandArgs, cwd) {
  const result = spawnSync(command, commandArgs, {
    cwd,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  })
  return { status: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

/** Is this exact version already on the registry? Anything but a clear "not found" is an error. */
function published(name, version) {
  const result = run('npm', ['view', `${name}@${version}`, 'version', '--json'], root)
  if (result.status === 0) return result.stdout.trim() !== ''
  if (/E404|404 Not Found/.test(result.stderr)) return false
  throw new Error(`could not ask the registry about ${name}@${version}:\n${result.stderr}`)
}

const outDir = mkdtempSync(join(tmpdir(), 'lovely-alert-publish-'))
let failed = false

for (const dir of PACKAGES) {
  const cwd = join(root, dir)
  const {
    name,
    version,
    private: isPrivate,
  } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'))
  if (isPrivate) continue

  const exists = published(name, version)
  if (exists && !dryRun) {
    console.log(`• ${name}@${version} is already on npm, skipped`)
    continue
  }

  const pack = run('pnpm', ['pack', '--pack-destination', outDir], cwd)
  const tarball = pack.stdout.trim().split(/\r?\n/).at(-1)
  if (pack.status !== 0 || !tarball?.endsWith('.tgz')) {
    console.error(`✗ pnpm pack failed for ${name}:\n${pack.stderr || pack.stdout}`)
    failed = true
    break
  }

  const publishArgs = ['publish', tarball, '--tag', tag, '--access', 'public']
  if (dryRun) publishArgs.push('--dry-run')
  const result = run('npm', publishArgs, root)
  process.stdout.write(result.stdout)
  if (result.status !== 0) {
    console.error(result.stderr)
    console.error(
      [
        `✗ publishing ${name}@${version} failed.`,
        'If npm answered E404, E403 or ENEEDAUTH, check this package on npmjs.com:',
        `  Settings → Trusted publishing → GitHub Actions: user "xShiroeNguyenx",`,
        '  repository "lovely-alert", workflow filename "release.yml" (all case-sensitive),',
        '  and that the workflow job has `permissions: id-token: write`.',
      ].join('\n'),
    )
    failed = true
    break
  }
  console.log(
    `✓ ${name}@${version} ${dryRun ? '(dry run) ' : ''}published to "${tag}"${exists ? ' (version exists; dry run only)' : ''}`,
  )
}

process.exit(failed ? 1 : 0)
