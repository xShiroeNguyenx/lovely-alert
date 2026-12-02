import { expect, test } from '@playwright/test'
import { hydrated, openDialog, watchErrors } from './helpers'

test('home loads without console errors', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dialogs that grow out of')
  await hydrated(page, 'HeroDemo')
  await page.getByRole('button', { name: /toast\(\) × 4/ }).scrollIntoViewIfNeeded()
  await hydrated(page, 'HomeDemos')
  expect(errors).toEqual([])
})

test('hero demo opens a dialog from the button; Escape closes it and focus returns', async ({
  page,
}) => {
  await page.goto('./')
  await hydrated(page, 'HeroDemo')
  const button = page.getByRole('button', { name: 'Delete a project' })
  await button.click()
  const dialog = page.getByRole('alertdialog', { name: /Delete “Q3 roadmap”/ })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(openDialog(page)).toHaveCount(0)
  await expect(button).toBeFocused()
})

test('theme switch changes the page and the dialogs follow it', async ({ page }) => {
  await page.goto('./')
  await hydrated(page, 'HeroDemo')
  const html = page.locator('html')

  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const bodyDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)

  await page.getByRole('button', { name: 'Publish a post' }).click()
  await expect(openDialog(page)).toHaveAttribute('data-la-theme', 'dark')
  await page.keyboard.press('Escape')
  await expect(openDialog(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  const bodyLight = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(bodyLight).not.toBe(bodyDark)

  await page.getByRole('button', { name: 'Publish a post' }).click()
  await expect(openDialog(page)).toHaveAttribute('data-la-theme', 'light')
  await page.keyboard.press('Escape')

  // The choice survives a reload, and the overlays pick it up again.
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await hydrated(page, 'HeroDemo')
  await page.getByRole('button', { name: 'Publish a post' }).click()
  await expect(openDialog(page)).toHaveAttribute('data-la-theme', 'light')

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Auto', exact: true }).click()
  await expect(html).not.toHaveAttribute('data-theme', /.*/)
})

test('a live toast demo shows toasts', async ({ page }) => {
  await page.goto('./')
  const tile = page.getByRole('button', { name: /toast\(\) × 4/ })
  await tile.scrollIntoViewIfNeeded()
  await hydrated(page, 'HomeDemos')
  await tile.click()
  await expect(page.locator('.la-toast').first()).toBeVisible()
})
