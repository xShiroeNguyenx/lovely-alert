// Page-wide behaviour: the theme switch (page + overlays), copy buttons, and restoring the
// library defaults after an example changed them with configure().
import { configure, en } from 'lovely-alert'

export type Mode = 'auto' | 'light' | 'dark'
const KEY = 'la-docs-theme'

export function currentMode(): Mode {
  const value = document.documentElement.dataset.theme
  return value === 'light' || value === 'dark' ? value : 'auto'
}

/** Defaults of the docs: what every page starts with, and what a run returns to. */
export function resetLovely(): void {
  configure({
    theme: currentMode(),
    skin: 'solid',
    scrollLock: true,
    locale: en,
    toast: { position: 'bottom-end', max: 3, duration: 4000 },
  })
}

export function setMode(mode: Mode): void {
  const root = document.documentElement
  if (mode === 'auto') delete root.dataset.theme
  else root.dataset.theme = mode
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    // Storage can be blocked; the choice still applies to this page.
  }
  configure({ theme: mode })
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-set-theme]')) {
    button.setAttribute('aria-pressed', String(button.dataset.setTheme === mode))
  }
  document.dispatchEvent(new CustomEvent('docs:theme', { detail: mode }))
}

/** Wire up the theme switch and copy buttons. Called once per page by the layout. */
export function initSite(): void {
  resetLovely()
  const mode = currentMode()
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-set-theme]')) {
    button.setAttribute('aria-pressed', String(button.dataset.setTheme === mode))
    button.addEventListener('click', () => setMode(button.dataset.setTheme as Mode))
  }
  // Fenced code in Markdown gets the same copy button as <CodeBlock>.
  for (const pre of document.querySelectorAll<HTMLPreElement>('.prose pre.astro-code')) {
    if (pre.parentElement?.classList.contains('code-block')) continue
    const wrap = document.createElement('div')
    wrap.className = 'code-block'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'btn btn-ghost btn-small copy'
    button.dataset.copy = ''
    button.innerHTML = '<span data-label>Copy</span><span class="visually-hidden"> code</span>'
    pre.replaceWith(wrap)
    wrap.append(button, pre)
  }
  document.addEventListener('click', async (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-copy]')
    if (!button) return
    const source = button.dataset.copy
      ? document.getElementById(button.dataset.copy)
      : button.parentElement?.querySelector('pre')
    const text = source?.textContent ?? ''
    const label = button.querySelector('[data-label]') ?? button
    const before = label.textContent
    try {
      await navigator.clipboard.writeText(text)
      label.textContent = 'Copied'
    } catch {
      label.textContent = 'Copy failed'
    }
    setTimeout(() => {
      label.textContent = before
    }, 1600)
  })
}
