import { hasDOM } from '../scope'
import { type ThemeCssOptions, type ThemeTokens, themeCss } from './theme'

const sheets = new Map<string, CSSStyleSheet>()

/**
 * Apply a theme to the page and return its CSS (handy to save into a stylesheet).
 * Calling it again with the same name replaces that theme instead of stacking another.
 *
 *   defineTheme({ accent: '#6d28d9', radius: '14px' })
 *   defineTheme({ accent: '#0f766e' }, { name: 'teal' })  // used with configure({ skin: 'teal' })
 */
export function defineTheme(tokens: ThemeTokens, options: ThemeCssOptions = {}): string {
  const css = themeCss(tokens, options)
  if (!hasDOM()) return css
  const key = options.name ?? ''
  let sheet = sheets.get(key)
  if (!sheet) {
    sheet = new CSSStyleSheet()
    sheets.set(key, sheet)
    document.adoptedStyleSheets.push(sheet)
  }
  sheet.replaceSync(css)
  return css
}
