/** How far up a sheet can be pulled before it stops following the finger (px). */
const MAX_OVERPULL = 28

/**
 * Where the sheet sits for a vertical drag of `distance` px (positive = down).
 * Down follows the finger 1:1; up resists, like pulling against a spring. Pure.
 */
export function sheetOffset(distance: number): number {
  return distance >= 0 ? distance : -Math.min(MAX_OVERPULL, Math.sqrt(-distance) * 2.5)
}

/**
 * Should letting go close the sheet? Yes when dragged down far enough (relative
 * to its height), or flicked down quickly. Pure.
 *
 * `velocity` is in px/ms, positive downwards, measured at release.
 */
export function sheetShouldClose(distance: number, velocity: number, height: number): boolean {
  if (distance <= 0) return false
  if (distance >= Math.min(height * 0.3, 200)) return true
  return velocity >= 0.5 && distance >= 24
}
