/**
 * Theme tokens. Each maps to one `--la-*` custom property. A value may be a plain CSS
 * value, or `{ light, dark }` to follow the colour scheme.
 */
export interface ThemeTokens {
  font?: ThemeValue
  /** Primary action colour, and the neutral tone. */
  accent?: ThemeValue
  /** Text on top of `accent`. */
  onAccent?: ThemeValue
  surface?: ThemeValue
  onSurface?: ThemeValue
  muted?: ThemeValue
  border?: ThemeValue
  backdrop?: ThemeValue
  focus?: ThemeValue
  success?: ThemeValue
  danger?: ThemeValue
  warning?: ThemeValue
  info?: ThemeValue
  question?: ThemeValue
  /** Text on top of a tone colour (icon badges, the danger button). */
  onTone?: ThemeValue
  radius?: ThemeValue
  radiusControl?: ThemeValue
  /** Default dialog width. */
  width?: ThemeValue
  shadow?: ThemeValue
  toastBg?: ThemeValue
  toastFg?: ThemeValue
  toastWidth?: ThemeValue
}

export type ThemeValue = string | { light: string; dark: string }

export const TOKEN_NAMES = [
  'font',
  'accent',
  'onAccent',
  'surface',
  'onSurface',
  'muted',
  'border',
  'backdrop',
  'focus',
  'success',
  'danger',
  'warning',
  'info',
  'question',
  'onTone',
  'radius',
  'radiusControl',
  'width',
  'shadow',
  'toastBg',
  'toastFg',
  'toastWidth',
] as const satisfies readonly (keyof ThemeTokens)[]

/** `radiusControl` → `--la-radius-control`. Pure. */
export const tokenProperty = (name: string): string =>
  `--la-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`

/**
 * Values end up inside a stylesheet, so anything that could close the declaration or the
 * rule (or open a comment, or escape) is refused rather than escaped. Pure.
 */
export function checkValue(name: string, value: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new TypeError(`Theme token "${name}" is empty.`)
  if (/[;{}<>\\]|\/\*|\*\//.test(trimmed)) {
    throw new TypeError(`Theme token "${name}" contains characters that are not allowed: ${value}`)
  }
  return trimmed
}

/** Skin names become attribute selectors: keep them boring. Pure. */
export function checkName(name: string): string {
  if (!/^[a-z][a-z0-9-]{0,31}$/.test(name)) {
    throw new TypeError(
      `Theme name "${name}" must start with a letter and use only a-z, 0-9 and "-".`,
    )
  }
  return name
}

export interface ThemeCssOptions {
  /**
   * Apply only where `data-la-skin` matches this name (use it with `configure({ skin })` or
   * the `skin` option). Without a name, the tokens apply to every dialog and toast.
   */
  name?: string
}

/**
 * The stylesheet for a set of tokens. It goes into the `lovely-alert.skins` layer, so it wins
 * over the defaults but your own unlayered CSS still wins over it. Pure.
 */
export function themeCss(tokens: ThemeTokens, options: ThemeCssOptions = {}): string {
  const declarations: string[] = []
  for (const [key, raw] of Object.entries(tokens) as [string, ThemeValue | undefined][]) {
    if (raw === undefined) continue
    if (!(TOKEN_NAMES as readonly string[]).includes(key)) {
      throw new TypeError(`Unknown theme token "${key}". Known tokens: ${TOKEN_NAMES.join(', ')}.`)
    }
    const value =
      typeof raw === 'string'
        ? checkValue(key, raw)
        : `light-dark(${checkValue(key, raw.light)}, ${checkValue(key, raw.dark)})`
    declarations.push(`    ${tokenProperty(key)}: ${value};`)
  }
  const scope = options.name ? `[data-la-skin="${checkName(options.name)}"]` : ''
  return [
    // Name every layer first, in order: this sheet may be added before the library's own.
    '@layer lovely-alert.tokens, lovely-alert.base, lovely-alert.parts, lovely-alert.skins;',
    '@layer lovely-alert.skins {',
    `  :where(.la-dialog, .la-toaster)${scope} {`,
    ...declarations,
    '  }',
    '}',
    '',
  ].join('\n')
}
