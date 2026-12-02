// Celebrations, kept out of the main entry:
//   import { confetti, chime } from 'lovely-alert/effects'
import type { Tone } from '../dialog/types'
import { prefersReducedMotion } from '../motion/morph'

export interface ConfettiOptions {
  /** Number of pieces. Default: `120`. */
  count?: number
  /** Milliseconds before the last piece is gone. Default: `1800`. */
  duration?: number
  colors?: readonly string[]
  /** Where the burst starts, as fractions of the viewport. Default: `{ x: 0.5, y: 0.35 }`. */
  origin?: { x: number; y: number }
}

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#a855f7', '#ec4899']

/**
 * A canvas confetti burst. The canvas is a popover, so it shows in the top layer, above an
 * open modal dialog too. Resolves when it is over. Does nothing with reduced motion.
 */
export function confetti(options: ConfettiOptions = {}): Promise<void> {
  if (typeof document === 'undefined' || prefersReducedMotion()) return Promise.resolve()
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve()

  canvas.setAttribute('popover', 'manual')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.className = 'la-confetti'
  canvas.style.cssText =
    'position:fixed;inset:0;inline-size:100vw;block-size:100vh;max-inline-size:none;max-block-size:none;margin:0;padding:0;border:0;background:transparent;pointer-events:none'
  const scale = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(innerWidth * scale)
  canvas.height = Math.round(innerHeight * scale)
  context.scale(scale, scale)
  document.body.append(canvas)
  canvas.showPopover()

  const colors = options.colors?.length ? options.colors : COLORS
  const origin = options.origin ?? { x: 0.5, y: 0.35 }
  const duration = options.duration ?? 1800
  const pieces = Array.from({ length: options.count ?? 120 }, () => {
    const angle = Math.random() * Math.PI * 2
    const speed = 4 + Math.random() * 9
    return {
      x: innerWidth * origin.x,
      y: innerHeight * origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 6,
      size: 5 + Math.random() * 6,
      spin: Math.random() * Math.PI,
      color: colors[Math.floor(Math.random() * colors.length)] ?? '#3b82f6',
    }
  })

  return new Promise((resolve) => {
    const start = performance.now()
    const frame = (now: number): void => {
      const elapsed = now - start
      const fade = Math.max(0, 1 - Math.max(0, elapsed - duration * 0.6) / (duration * 0.4))
      context.clearRect(0, 0, innerWidth, innerHeight)
      context.globalAlpha = fade
      for (const piece of pieces) {
        piece.vx *= 0.985
        piece.vy = piece.vy * 0.985 + 0.32
        piece.x += piece.vx
        piece.y += piece.vy
        piece.spin += 0.12
        context.save()
        context.translate(piece.x, piece.y)
        context.rotate(piece.spin)
        context.fillStyle = piece.color
        context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2)
        context.restore()
      }
      if (elapsed < duration) {
        requestAnimationFrame(frame)
      } else {
        canvas.remove()
        resolve()
      }
    }
    requestAnimationFrame(frame)
  })
}

/** Notes per tone, in Hz: rising for good news, falling for bad. */
export const CHIMES: Record<Tone, readonly number[]> = {
  neutral: [660],
  success: [523.25, 659.25, 783.99],
  info: [587.33, 739.99],
  question: [587.33, 698.46],
  warning: [493.88, 493.88],
  danger: [392, 311.13],
}

let audio: AudioContext | undefined

/** How long to wait for the browser to let audio start before giving up silently (ms). */
const RESUME_TIMEOUT = 250

/**
 * A short synthesized cue for a tone. Browsers only allow sound after a user gesture, so
 * call it from a click handler (or right after one). Resolves when it has played.
 */
export async function chime(tone: Tone = 'neutral', volume = 0.12): Promise<void> {
  if (typeof AudioContext === 'undefined') return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') {
    // resume() can stay pending forever: no user gesture yet, or no audio device at all
    // (headless CI). Never let a sound effect block the caller.
    await Promise.race([
      audio.resume().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, RESUME_TIMEOUT)),
    ])
  }
  if (audio.state !== 'running') {
    // Stay silent, and start fresh next time (the next call may follow a gesture).
    void audio.close().catch(() => undefined)
    audio = undefined
    return
  }
  const notes = CHIMES[tone]
  const step = 0.09
  const start = audio.currentTime + 0.01
  notes.forEach((frequency, index) => {
    if (!audio) return
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    const at = start + index * step
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.32)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(at)
    oscillator.stop(at + 0.34)
  })
  await new Promise((resolve) => setTimeout(resolve, (notes.length * step + 0.35) * 1000))
}
