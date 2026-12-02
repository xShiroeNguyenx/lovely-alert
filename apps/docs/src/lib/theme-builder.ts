// Pure state for the theme builder: which controls exist, their starting values, and how the
// edited values become `ThemeTokens` for defineTheme()/themeCss(). Token names and their
// descriptions come from the catalog reference; this file only decides how each one is edited.
import type { ThemeTokens } from 'lovely-alert'

export type ColorToken =
  | 'accent'
  | 'onAccent'
  | 'surface'
  | 'onSurface'
  | 'muted'
  | 'focus'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'question'
  | 'toastBg'
  | 'toastFg'

export type SizeToken = 'radius' | 'radiusControl' | 'width' | 'toastWidth'

export interface ColorPair {
  light: string
  dark: string
}

export interface SizeControl {
  unit: 'px' | 'rem'
  min: number
  max: number
  step: number
  value: number
}

/** Hex approximations of the library defaults (colour inputs only speak sRGB hex). */
export const COLOR_DEFAULTS: Readonly<Record<ColorToken, ColorPair>> = {
  accent: { light: '#1f222b', dark: '#f2f3f6' },
  onAccent: { light: '#fcfcfc', dark: '#1c1e24' },
  surface: { light: '#ffffff', dark: '#1e2025' },
  onSurface: { light: '#1c1f27', dark: '#f2f3f6' },
  muted: { light: '#5f6573', dark: '#a7acb8' },
  focus: { light: '#2f74d0', dark: '#6aa5ec' },
  success: { light: '#2e9a5c', dark: '#2e9a5c' },
  danger: { light: '#c8322b', dark: '#c8322b' },
  warning: { light: '#d38a12', dark: '#d38a12' },
  info: { light: '#2f74d0', dark: '#2f74d0' },
  question: { light: '#7b4bd1', dark: '#7b4bd1' },
  toastBg: { light: '#1f2129', dark: '#f6f7f9' },
  toastFg: { light: '#f6f7f9', dark: '#1c1e24' },
}

export const SIZE_DEFAULTS: Readonly<Record<SizeToken, SizeControl>> = {
  radius: { unit: 'px', min: 0, max: 40, step: 1, value: 24 },
  radiusControl: { unit: 'px', min: 0, max: 24, step: 1, value: 13 },
  width: { unit: 'rem', min: 18, max: 40, step: 0.5, value: 27 },
  toastWidth: { unit: 'rem', min: 16, max: 32, step: 0.5, value: 22 },
}

export const FONTS = [
  { label: 'Page font (inherit)', value: 'inherit' },
  { label: 'System UI', value: 'system-ui, sans-serif' },
  { label: 'Rounded', value: 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif' },
  { label: 'Serif', value: 'ui-serif, Georgia, serif' },
  { label: 'Monospace', value: 'ui-monospace, "Cascadia Code", Menlo, monospace' },
] as const

export const SKINS = ['solid', 'glass', 'minimal'] as const
export type Skin = (typeof SKINS)[number]

export interface BuilderState {
  colors: Partial<Record<ColorToken, ColorPair>>
  sizes: Partial<Record<SizeToken, number>>
  font?: string
}

/** A starting point that visibly differs from the defaults. */
export const STARTER: BuilderState = {
  colors: {
    accent: { light: '#6d28d9', dark: '#c4b5fd' },
    onAccent: { light: '#ffffff', dark: '#1e1033' },
  },
  sizes: { radius: 20 },
}

/** Only the tokens that were edited, so the exported CSS stays minimal. Pure. */
export function toTokens(state: BuilderState): ThemeTokens {
  const tokens: ThemeTokens = {}
  for (const [name, pair] of Object.entries(state.colors) as [ColorToken, ColorPair][]) {
    tokens[name] = pair.light === pair.dark ? pair.light : { light: pair.light, dark: pair.dark }
  }
  for (const [name, value] of Object.entries(state.sizes) as [SizeToken, number][]) {
    tokens[name] = `${value}${SIZE_DEFAULTS[name].unit}`
  }
  if (state.font && state.font !== 'inherit') tokens.font = state.font
  return tokens
}

/** CSS custom properties for the static preview card, the same way the library sets them. Pure. */
export function previewStyle(tokens: ThemeTokens): Record<string, string> {
  const style: Record<string, string> = {}
  for (const [name, value] of Object.entries(tokens)) {
    if (value === undefined) continue
    const property = `--la-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
    style[property] =
      typeof value === 'string' ? value : `light-dark(${value.light}, ${value.dark})`
  }
  return style
}
