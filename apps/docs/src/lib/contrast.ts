// WCAG contrast helpers, used to lift editor token colours that third-party themes draw below
// 4.5:1. Pure.

export type Rgb = readonly [number, number, number]

/** `rgb(1, 2, 3)` / `rgba(1, 2, 3, 0.5)` / `#abc` / `#aabbcc` → [r, g, b]; null otherwise. */
export function parseColor(value: string): Rgb | null {
  const rgb = value.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  const hex = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1]
  if (!hex) return null
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)) as unknown as Rgb
}

const channel = (value: number): number => {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * The colour closest to `fg` (mixed toward white on dark backgrounds, toward black on light
 * ones) that reaches `target` against `bg`. Returns `fg` unchanged when it already does.
 */
export function ensureContrast(fg: Rgb, bg: Rgb, target = 4.5): Rgb {
  if (contrast(fg, bg) >= target) return fg
  const toward = luminance(bg) < 0.5 ? 255 : 0
  for (let step = 1; step <= 20; step++) {
    const t = step / 20
    const mixed = fg.map((c) => Math.round(c + (toward - c) * t)) as unknown as Rgb
    if (contrast(mixed, bg) >= target) return mixed
  }
  return toward === 255 ? [255, 255, 255] : [0, 0, 0]
}

export const toCss = ([r, g, b]: Rgb): string => `rgb(${r}, ${g}, ${b})`
