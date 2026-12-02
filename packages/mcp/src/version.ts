import { readFileSync } from 'node:fs'

// `../package.json` is the package root from both src/ (tests) and dist/ (published).
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  version: string
}

/** The server version, read from package.json so it can never drift from the release. */
export const VERSION: string = pkg.version
