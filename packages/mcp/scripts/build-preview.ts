// Writes dist/preview.html: the MCP Apps view with the LovelyAlert IIFE and the ext-apps bridge
// inlined. Runs after `tsc -p tsconfig.build.json`, with Node's type stripping:
//   node scripts/build-preview.ts
import { readFile, writeFile } from 'node:fs/promises'
import type { buildPreviewFromSources as Build } from '../src/preview.ts'

const root = new URL('../', import.meta.url)
const { buildPreviewFromSources } = (await import(new URL('dist/preview.js', root).href)) as {
  buildPreviewFromSources: typeof Build
}
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8')) as { version: string }
const html = buildPreviewFromSources(pkg.version)
await writeFile(new URL('dist/preview.html', root), html)
console.log(`preview.html: ${(html.length / 1024).toFixed(0)} KiB`)
