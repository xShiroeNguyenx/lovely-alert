/** Geometry + Web Animations for "grow out of the trigger, shrink back into it". */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Never squash further than this: tiny triggers would otherwise smear the surface into a line. */
const MIN_SCALE = 0.25
/** Entrance/exit when there is no usable trigger. */
export const REST_TRANSFORM = 'translateY(12px) scale(0.96)'
export const SHEET_TRANSFORM = 'translateY(100%)'

/**
 * The transform that makes an element laid out at `to` appear to sit on top of
 * `from` (centres aligned, scaled towards its size). Pure.
 */
export function morphTransform(from: Box, to: Box): string {
  if (to.width <= 0 || to.height <= 0) return REST_TRANSFORM
  const dx = from.left + from.width / 2 - (to.left + to.width / 2)
  const dy = from.top + from.height / 2 - (to.top + to.height / 2)
  const sx = clamp(from.width / to.width, MIN_SCALE, 1)
  const sy = clamp(from.height / to.height, MIN_SCALE, 1)
  return `translate(${round(dx)}px, ${round(dy)}px) scale(${round(sx)}, ${round(sy)})`
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))
const round = (value: number): number => Math.round(value * 1000) / 1000

/** A trigger is only a usable origin while it is attached and actually on screen. */
export function originBox(origin: Element | null | undefined): Box | null {
  if (!origin?.isConnected) return null
  const rect = origin.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return null
  const offscreen =
    rect.bottom < 0 || rect.right < 0 || rect.top > innerHeight || rect.left > innerWidth
  return offscreen ? null : rect
}

export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export interface Motion {
  easing: string
  duration: number
}

/** Read a spring token pair (`--la-spring-x`, `--la-spring-x-duration`) off an element. */
export function readSpring(element: Element, name: string): Motion {
  const style = getComputedStyle(element)
  const easing = style.getPropertyValue(`--la-spring-${name}`).trim()
  const duration = Number.parseFloat(style.getPropertyValue(`--la-spring-${name}-duration`))
  return {
    easing: easing || 'cubic-bezier(0.2, 0.9, 0.3, 1)',
    duration: Number.isFinite(duration) ? duration : 350,
  }
}

/** CSS decides (via a container query) whether a dialog is currently shown as a bottom sheet. */
export const presentsAsSheet = (surface: Element): boolean =>
  getComputedStyle(surface).getPropertyValue('--la-presentation').trim() === 'sheet'

/** The transform a surface starts from / returns to. */
export function hiddenTransform(surface: HTMLElement, origin: Element | null | undefined): string {
  if (presentsAsSheet(surface)) return SHEET_TRANSFORM
  const from = originBox(origin)
  return from ? morphTransform(from, surface.getBoundingClientRect()) : REST_TRANSFORM
}

/** Animate a surface in from its hidden transform. Interruptible: `leave` picks up mid-flight. */
export function enter(surface: HTMLElement, origin: Element | null | undefined): void {
  if (prefersReducedMotion()) {
    surface.animate({ opacity: [0, 1] }, { duration: 120, easing: 'ease-out' })
    return
  }
  const from = hiddenTransform(surface, origin)
  const spring = readSpring(surface, from === SHEET_TRANSFORM ? 'soft' : 'snappy')
  surface.animate({ transform: [from, 'none'] }, spring)
  surface.animate({ opacity: [0, 1] }, { duration: 140, easing: 'ease-out' })
}

/** Animate a surface out. Resolves when it is fully gone; the caller then removes it. */
export async function leave(
  surface: HTMLElement,
  origin: Element | null | undefined,
): Promise<void> {
  const reduced = prefersReducedMotion()
  const options: KeyframeAnimationOptions = {
    duration: reduced ? 100 : 190,
    easing: 'cubic-bezier(0.4, 0, 0.9, 0.4)',
    fill: 'forwards',
  }
  // Single keyframes animate from wherever the surface currently is, so closing
  // during the entrance continues smoothly instead of jumping.
  const animations = [surface.animate({ opacity: 0 }, options)]
  if (!reduced) {
    animations.push(surface.animate({ transform: hiddenTransform(surface, origin) }, options))
  }
  await Promise.allSettled(animations.map((animation) => animation.finished))
}
