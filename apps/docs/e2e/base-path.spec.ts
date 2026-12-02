// Builds the site under a sub-path (as on GitHub Pages) and checks that every internal link and
// asset starts with the base and points at a file that exists.
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'

const BASE = '/lovely-alert/'
const root = resolve(import.meta.dirname, '..')
const out = join(root, 'dist', 'base-path')

const htmlFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name.startsWith('.') ? [] : htmlFiles(path)
    return name.endsWith('.html') ? [path] : []
  })

test('every internal link and asset works under a sub-path', () => {
  test.setTimeout(240_000)
  execSync('pnpm exec astro build', {
    cwd: root,
    stdio: 'pipe',
    env: {
      ...process.env,
      DOCS_BASE: BASE,
      DOCS_SITE: 'https://example.github.io',
      DOCS_OUT_DIR: out,
    },
  })

  const files = htmlFiles(out)
  expect(files.length).toBeGreaterThan(15)
  const problems: string[] = []
  let checked = 0
  for (const file of files) {
    const html = readFileSync(file, 'utf8')
    const page = file.slice(out.length)
    const pattern = /\s(?:href|src|component-url|renderer-url|before-hydration-url)="([^"]+)"/g
    for (const [, raw = ''] of html.matchAll(pattern)) {
      const value = raw.replace(/&amp;/g, '&')
      if (/^(?:[a-z]+:|#|\/\/)/i.test(value)) continue
      checked += 1
      if (!value.startsWith(BASE)) {
        problems.push(`${page}: "${value}" does not start with ${BASE}`)
        continue
      }
      const path = decodeURIComponent(value.slice(BASE.length).split(/[?#]/)[0] ?? '')
      const target = join(out, path, path === '' || path.endsWith('/') ? 'index.html' : '')
      if (!existsSync(target)) problems.push(`${page}: "${value}" does not resolve`)
    }
    // The canonical URL uses the configured site.
    if (!html.includes('<link rel="canonical" href="https://example.github.io/lovely-alert/')) {
      problems.push(`${page}: canonical link missing or without the site`)
    }
  }
  expect(problems).toEqual([])
  expect(checked).toBeGreaterThan(200)
})
