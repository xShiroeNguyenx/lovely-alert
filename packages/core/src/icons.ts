export type IconName = 'success' | 'danger' | 'warning' | 'info' | 'question' | 'close'

const SVG_NS = 'http://www.w3.org/2000/svg'

type Shape = { d: string; delay?: boolean } | { dot: [x: number, y: number] }

/** Strokes use `pathLength="1"` so the CSS draw animation is independent of path length. */
const SHAPES: Record<IconName, Shape[]> = {
  success: [{ d: 'M5 12.5l4.5 4.5L19 7' }],
  danger: [{ d: 'M7 7l10 10' }, { d: 'M17 7L7 17', delay: true }],
  warning: [{ d: 'M12 6v8' }, { dot: [12, 18] }],
  info: [{ dot: [12, 6.5] }, { d: 'M12 10.5v7.5' }],
  question: [{ d: 'M9 9a3 3 0 1 1 4.2 2.8c-1 .6-1.2 1.1-1.2 2.2' }, { dot: [12, 18] }],
  close: [{ d: 'M7 7l10 10' }, { d: 'M17 7L7 17' }],
}

/** Build an icon with DOM APIs (no innerHTML, so it works under Trusted Types). */
export function createIcon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'la-icon-svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  for (const shape of SHAPES[name]) {
    if ('dot' in shape) {
      const dot = document.createElementNS(SVG_NS, 'circle')
      dot.setAttribute('class', 'la-icon-dot')
      dot.setAttribute('cx', String(shape.dot[0]))
      dot.setAttribute('cy', String(shape.dot[1]))
      dot.setAttribute('r', '1.3')
      svg.append(dot)
    } else {
      const path = document.createElementNS(SVG_NS, 'path')
      path.setAttribute('class', shape.delay ? 'la-icon-draw la-icon-draw-2' : 'la-icon-draw')
      path.setAttribute('pathLength', '1')
      path.setAttribute('d', shape.d)
      svg.append(path)
    }
  }
  return svg
}
