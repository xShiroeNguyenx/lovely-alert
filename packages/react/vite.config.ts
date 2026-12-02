import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

/** Peer and core dependencies stay imports; the app's bundler resolves them once. */
const external = [/^react($|\/)/, /^react-dom($|\/)/, /^lovely-alert($|\/)/]

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2023',
    sourcemap: true,
    minify: false,
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    rolldownOptions: {
      external,
      // Server-component frameworks need this to treat the whole package as client code.
      output: { banner: "'use client';" },
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['src/**/*.ssr.test.{ts,tsx}'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.{ts,tsx}'],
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
