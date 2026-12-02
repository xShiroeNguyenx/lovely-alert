import { expect, test } from '@playwright/test'
import { hydrated, openDialog } from './helpers'

test('editing a token updates the preview, the live overlays and the exported CSS', async ({
  page,
}) => {
  await page.goto('theme-builder/')
  await hydrated(page, 'ThemeBuilder')
  const confirm = page.getByTestId('preview-light-confirm')
  const css = page.getByTestId('theme-css')
  await expect(css).toContainText('@layer lovely-alert.skins')
  await expect(css).toContainText('--la-accent: light-dark(#6d28d9, #c4b5fd);')

  await page.locator('input[data-token="accent-light"]').fill('#ff0000')
  await expect(confirm).toHaveCSS('background-color', 'rgb(255, 0, 0)')
  await expect(css).toContainText('--la-accent: light-dark(#ff0000, #c4b5fd);')

  await page.locator('input[data-token="danger-dark"]').fill('#00aa00')
  await expect(css).toContainText('--la-danger: light-dark(#c8322b, #00aa00);')

  // The real dialog gets the theme through defineTheme().
  await page.getByRole('button', { name: 'Open a dialog' }).click()
  await expect(openDialog(page)).toBeVisible()
  const accent = await openDialog(page).evaluate((element) =>
    getComputedStyle(element).getPropertyValue('--la-accent'),
  )
  expect(accent).toContain('#ff0000')
  await page.keyboard.press('Escape')
  await expect(openDialog(page)).toHaveCount(0)

  // A theme name scopes the CSS to a skin; the JavaScript tab shows defineTheme().
  await page.getByLabel('Theme name (optional)').fill('brand')
  await expect(css).toContainText('[data-la-skin="brand"]')
  await page.getByRole('button', { name: 'defineTheme', exact: true }).click()
  await expect(css).toContainText('defineTheme({')
  await expect(css).toContainText("{ name: 'brand' }")
})
