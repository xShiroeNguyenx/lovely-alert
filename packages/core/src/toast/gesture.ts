/** Drag further than this (px) and letting go dismisses. */
export const SWIPE_DISTANCE = 72
/** Or flick faster than this (px per ms), even over a short distance. */
export const SWIPE_VELOCITY = 0.45
/** A flick still has to travel a little, so a tap with a twitch does not count. */
const FLICK_MIN_DISTANCE = 12

/**
 * Decide what a finished horizontal drag means. Returns the direction to fling
 * the toast in (`-1` left, `1` right) or `0` to let it spring back. Pure.
 *
 * `velocity` is signed, in px/ms, measured at release.
 */
export function swipeOutcome(distance: number, velocity: number): -1 | 0 | 1 {
  const direction = Math.sign(distance) as -1 | 0 | 1
  if (direction === 0) return 0
  if (Math.abs(distance) >= SWIPE_DISTANCE) return direction
  // A flick only counts when it goes the same way as the drag: flicking back means "keep it".
  const flicked =
    Math.abs(velocity) >= SWIPE_VELOCITY &&
    Math.sign(velocity) === direction &&
    Math.abs(distance) >= FLICK_MIN_DISTANCE
  return flicked ? direction : 0
}
