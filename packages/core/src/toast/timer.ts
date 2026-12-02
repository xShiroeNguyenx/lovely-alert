/** A countdown that can be paused and resumed without losing the time already spent. */
export class Countdown {
  private handle: ReturnType<typeof setTimeout> | undefined
  private startedAt = 0
  private remaining: number
  private readonly onDone: () => void

  constructor(duration: number, onDone: () => void) {
    this.remaining = duration
    this.onDone = onDone
  }

  get running(): boolean {
    return this.handle !== undefined
  }

  resume(): void {
    if (this.running || this.remaining <= 0) return
    this.startedAt = Date.now()
    this.handle = setTimeout(() => {
      this.handle = undefined
      this.remaining = 0
      this.onDone()
    }, this.remaining)
  }

  pause(): void {
    if (!this.running) return
    clearTimeout(this.handle)
    this.handle = undefined
    this.remaining = Math.max(0, this.remaining - (Date.now() - this.startedAt))
  }

  /** Stop for good. */
  clear(): void {
    clearTimeout(this.handle)
    this.handle = undefined
    this.remaining = 0
  }
}
