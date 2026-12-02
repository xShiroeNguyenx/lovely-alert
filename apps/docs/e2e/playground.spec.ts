import { expect, test } from '@playwright/test'
import { base64url, hydrated, openDialog } from './helpers'

const open = async (page: import('@playwright/test').Page, code: string) => {
  await page.goto(`playground/#code=${base64url(code)}`)
  await hydrated(page, 'Playground')
  await expect(page.locator('.cm-content')).toContainText(code.split('\n')[0] ?? '')
}

test('runs shared code and reports an async error', async ({ page }) => {
  await open(
    page,
    [
      "console.log('hello from the playground')",
      'await new Promise((resolve) => setTimeout(resolve, 50))',
      "throw new Error('async boom')",
    ].join('\n'),
  )
  await page.getByTestId('run').click()
  const output = page.getByTestId('output')
  await expect(output).toContainText('hello from the playground')
  await expect(output).toContainText('Error: async boom')
  await expect(page.getByRole('status').filter({ hasText: 'error' })).toBeVisible()
})

test('reports syntax errors and errors thrown later', async ({ page }) => {
  await open(
    page,
    "setTimeout(() => { throw new Error('late boom') }, 20)\nconsole.log('scheduled')",
  )
  await page.getByTestId('run').click()
  const output = page.getByTestId('output')
  await expect(output).toContainText('scheduled')
  await expect(output).toContainText('late boom')

  await open(page, 'const = 1')
  await page.getByTestId('run').click()
  await expect(page.getByTestId('output')).toContainText('SyntaxError')
})

test('runs the API with or without imports, and Ctrl+Enter runs', async ({ page }) => {
  await open(
    page,
    [
      "import { alert as show } from 'lovely-alert'",
      "import vi from 'lovely-alert/locales/vi'",
      'console.log(typeof toast, typeof otp, typeof confetti, vi.ok)',
      "await show('From the playground')",
    ].join('\n'),
  )
  await page.locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByTestId('output')).toContainText('function function function')
  await expect(openDialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('status').filter({ hasText: 'Finished' })).toBeVisible()
})

test('loads a catalog preset and shares it as a link', async ({ page }) => {
  await page.goto('playground/')
  await hydrated(page, 'Playground')
  await page.getByLabel('Load an example').selectOption('dialog-tones')
  // The preset is TypeScript in the catalog; the playground gets it as JavaScript.
  await expect(page.locator('.cm-content')).toContainText("const tones = ['neutral'")
  await expect(page.locator('.cm-content')).not.toContainText('type Tone')
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page).toHaveURL(/#code=[\w-]+/)
})
