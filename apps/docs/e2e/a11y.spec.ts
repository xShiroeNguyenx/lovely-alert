import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { hydrated } from './helpers'

const pages = [
  { path: './', island: 'HeroDemo' },
  { path: 'docs/dialogs/' },
  { path: 'examples/' },
  { path: 'playground/', island: 'Playground' },
  { path: 'theme-builder/', island: 'ThemeBuilder' },
  { path: 'reference/' },
]

for (const scheme of ['light', 'dark'] as const) {
  for (const { path, island } of pages) {
    test(`no serious axe violations on ${path} (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto(path)
      if (island) await hydrated(page, island)
      // The editor lifts low-contrast token colours once highlighting has settled.
      if (island === 'Playground') {
        await page.locator('.pg-editor[data-scheme]').waitFor()
        await page.waitForTimeout(500)
      }
      const results = await new AxeBuilder({ page }).analyze()
      const serious = results.violations
        .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
        .map((violation) => ({
          id: violation.id,
          help: violation.help,
          targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
        }))
      expect(serious).toEqual([])
    })
  }
}

for (const { path } of pages.concat([{ path: 'docs/' }, { path: 'docs/migration/' }])) {
  test(`no horizontal scroll at 360px on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto(path)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
