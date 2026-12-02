import { readFileSync } from 'node:fs'
import { playwright } from '@vitest/browser-playwright'
import { browserslistToTargets, transform } from 'lightningcss'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Browsers with light-dark(), the newest CSS this library relies on. */
const CSS_TARGET = ['chrome123', 'edge123', 'firefox120', 'safari17.5']

/** Emit the same CSS the JS injects as a real file, for apps that prefer to link it themselves. */
function stylesheet(): Plugin {
  const parts = ['tokens', 'springs', 'skins', 'dialog', 'toast', 'form', 'inputs']
  return {
    name: 'lovely-alert:stylesheet',
    apply: 'build',
    generateBundle() {
      const source = parts
        .map((name) => readFileSync(new URL(`./src/styles/${name}.css`, import.meta.url), 'utf8'))
        .join('\n')
      const { code } = transform({
        filename: 'styles.css',
        code: Buffer.from(source),
        minify: true,
        targets: browserslistToTargets(['chrome 123', 'edge 123', 'firefox 120', 'safari 17.5']),
      })
      this.emitFile({ type: 'asset', fileName: 'styles.css', source: code })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: mode === 'iife' ? [] : [stylesheet()],
  build: {
    target: 'es2023',
    // Browsers with light-dark(): without this, the CSS minifier rewrites light-dark() and
    // oklch() into larger fallbacks for browsers this library does not support anyway.
    cssTarget: CSS_TARGET,
    cssMinify: true,
    sourcemap: true,
    // `vite build --mode iife` adds the single-file CDN build next to the ES modules.
    emptyOutDir: mode !== 'iife',
    lib:
      mode === 'iife'
        ? {
            entry: 'src/iife.ts',
            name: 'LovelyAlert',
            formats: ['iife'],
            fileName: () => 'lovely-alert.iife.js',
          }
        : {
            entry: {
              index: 'src/index.ts',
              inputs: 'src/inputs/index.ts',
              effects: 'src/effects/index.ts',
              elements: 'src/elements/index.ts',
              'locales/vi': 'src/locales/vi.ts',
            },
            formats: ['es'],
          },
    minify: mode === 'iife',
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: ['src/**/*.browser.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.ts'],
          // Three engines run in parallel; under that load animations can take longer than
          // the 1 s poll default. Each check is still a real wait for real behaviour.
          expect: { poll: { timeout: 3000 } },
          // By default every engine opens one page per CPU core (45 pages on a 16-core machine),
          // which starves the browsers and makes animation tests time out. A few each is plenty.
          maxWorkers: 4,
          // A project with its own worker limit runs in its own group: after the unit tests.
          sequence: { groupOrder: 1 },
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
          },
        },
      },
    ],
  },
}))
