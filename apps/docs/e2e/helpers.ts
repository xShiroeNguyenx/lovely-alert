import { expect, type Page } from '@playwright/test'

/** Collect console errors and uncaught exceptions for the whole test. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

/** Wait until the React island whose component URL contains `name` has hydrated. */
export async function hydrated(page: Page, name: string): Promise<void> {
  await expect(page.locator(`astro-island[component-url*="${name}"]`).first()).not.toHaveAttribute(
    'ssr',
    /.*/,
  )
}

/** The open LovelyAlert dialog (role dialog or alertdialog). */
export const openDialog = (page: Page) => page.locator('dialog.la-dialog[open]')

export const base64url = (text: string): string => Buffer.from(text, 'utf8').toString('base64url')
