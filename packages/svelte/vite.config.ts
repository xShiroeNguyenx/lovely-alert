import { svelte } from '@sveltejs/vite-plugin-svelte'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// The package itself is built by `svelte-package`; this config only drives the tests.
export default defineConfig({
  plugins: [svelte()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['src/tests/**/*.ssr.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/tests/**/*.browser.test.ts'],
          expect: { poll: { timeout: 3000 } },
          maxWorkers: 4,
          // A project with its own worker limit runs in its own group: after the SSR tests.
          sequence: { groupOrder: 1 },
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
})
