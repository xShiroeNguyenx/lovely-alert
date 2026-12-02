/**
 * Resolve once the finite animations and transitions on one of `root`'s
 * pseudo-elements (e.g. `::backdrop`) have finished. Replaces "wait N ms and hope".
 *
 * Scoped to a pseudo-element on purpose: unrelated animations inside the root,
 * like a long countdown bar, must not hold up closing.
 */
export async function settled(root: Element, pseudoElement: string): Promise<void> {
  const pending = root.getAnimations({ subtree: true }).filter((animation) => {
    const effect = animation.effect
    if (!(effect instanceof KeyframeEffect)) return false
    if (effect.target !== root || effect.pseudoElement !== pseudoElement) return false
    return Number.isFinite(effect.getComputedTiming().endTime)
  })
  await Promise.allSettled(pending.map((animation) => animation.finished))
}
