import vue from '@vitejs/plugin-vue'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

/** Peer and core dependencies stay imports; the app's bundler resolves them once. */
const external = [/^vue($|\/)/, /^@vue\//, /^lovely-alert($|\/)/]

export default defineConfig({
  plugins: [vue()],
  build: {
    target: 'es2023',
    sourcemap: true,
    minify: false,
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    rolldownOptions: { external },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['src/**/*.ssr.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.ts'],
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
