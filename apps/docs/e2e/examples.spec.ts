import { expect, test } from '@playwright/test'
import { openDialog, watchErrors } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('examples/')
})

for (const id of ['alert-basic', 'dialog-sheet', 'prompt-basic', 'inputs-otp']) {
  test(`Run "${id}" opens a dialog`, async ({ page }) => {
    const errors = watchErrors(page)
    const card = page.locator(`#${id}`)
    await card.getByRole('button', { name: /^Run/ }).click()
    await expect(openDialog(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(openDialog(page)).toHaveCount(0)
    expect(errors).toEqual([])
  })
}

test('Run "toast-variants" shows toasts', async ({ page }) => {
  await page.locator('#toast-variants').getByRole('button', { name: /^Run/ }).click()
  await expect(page.locator('.la-toast').first()).toBeVisible()
})

test('search filters the cards and keeps the query in the URL', async ({ page }) => {
  const search = page.getByLabel('Search examples')
  await search.fill('sheet')
  await expect(page.locator('#dialog-sheet')).toBeVisible()
  await expect(page.locator('#alert-basic')).toBeHidden()
  await expect(page.locator('#example-count')).toContainText('match')
  await expect(page).toHaveURL(/[?]q=sheet/)
  await search.fill('zzzz-nothing')
  await expect(page.getByText('No example matches')).toBeVisible()
})

test('framework tabs switch the import line on every card', async ({ page }) => {
  const card = page.locator('#confirm-basic')
  await expect(card.getByRole('tabpanel')).toContainText("from 'lovely-alert'")
  await card.getByRole('tab', { name: 'React' }).click()
  await expect(card.getByRole('tabpanel')).toContainText("from '@lovely-alert/react'")
  await expect(page.locator('#alert-basic').getByRole('tabpanel')).toContainText(
    "from '@lovely-alert/react'",
  )
  // Arrow keys move between tabs.
  await card.getByRole('tab', { name: 'React' }).press('ArrowRight')
  await expect(card.getByRole('tab', { name: 'Vue' })).toBeFocused()
  await expect(card.getByRole('tabpanel')).toContainText("from '@lovely-alert/vue'")
})

test('guides embed runnable examples', async ({ page }) => {
  await page.goto('docs/toasts/')
  await page.locator('#toast-promise').getByRole('button', { name: /^Run/ }).click()
  await expect(page.locator('.la-toast').first()).toBeVisible()
})
