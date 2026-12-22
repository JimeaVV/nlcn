// One clock for the whole page: the place in the story follows the scroll
// position, and the 3D scene, the stills and the captions follow the place.
import { clamp, follow, LENGTH, mix, type Motion } from './story'
import type { Scene } from './scene/scene'

export interface PlayerOptions {
  calm: boolean
  light: boolean
  /** Height of one screen in px; the largest one, so that a phone's address bar changes nothing. */
  screen(): number
  paint(s: number, scene: Scene | null): void
}

export function createPlayer({ calm, light, screen, paint }: PlayerOptions) {
  const motion: Motion = { x: clamp(scrollY / screen(), 0, LENGTH), v: 0 }
  let scene: Scene | null = null
  let target = motion.x
  let frame = 0
  let before = 0
  let jumped = -1e4
  let lastScroll = scrollY
  let restingSince = 0
  let skipped = false
  let ride = 0

  function tick(now: number) {
    frame = 0
    const resting = light && now - restingSince > 900
    // Nobody is scrolling: rain and steam get by with half the frames.
    if (resting && !skipped) {
      skipped = true
      frame = requestAnimationFrame(tick)
      return
    }
    skipped = false
    const dt = before === 0 ? 1 / 60 : Math.max(0.001, (now - before) / 1000)
    before = now
    const speed = now - jumped < 700 ? (calm ? 13 : 9) : 20
    const moving = follow(motion, target, speed, Math.min(dt, 0.05))
    if (moving) restingSince = now
    const alive = scene?.render(motion.x, target, dt, !resting) ?? false
    paint(motion.x, scene)
    if (moving || alive) frame ||= requestAnimationFrame(tick)
    else before = 0
  }
  function wake() {
    restingSince = performance.now()
    frame ||= requestAnimationFrame(tick)
  }

  function onScroll() {
    // A wheel notch, an arrow key: one big step instead of a movement.
    if (Math.abs(scrollY - lastScroll) > 40) jumped = performance.now()
    lastScroll = scrollY
    target = clamp(scrollY / screen(), 0, LENGTH)
    wake()
  }
  const stopRide = () => {
    cancelAnimationFrame(ride)
    ride = 0
  }
  const stoppers = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll)
  for (const name of stoppers) addEventListener(name, stopRide, { passive: true })
  wake()

  return {
    get place() {
      return motion.x
    },
    wake,
    setScene(next: Scene | null) {
      scene = next
      wake()
    },
    /** Scrolls to a place at walking pace; any touch takes over. */
    goTo(place: number) {
      stopRide()
      const from = scrollY / screen()
      const seconds = calm ? 0 : Math.min(3.2, 0.5 + Math.abs(place - from) * 1.15)
      const start = performance.now()
      const go = (now: number) => {
        const t = seconds === 0 ? 1 : clamp((now - start) / 1000 / seconds)
        scrollTo({ top: mix(from, place, t * t * (3 - 2 * t)) * screen(), behavior: 'instant' })
        ride = t < 1 ? requestAnimationFrame(go) : 0
      }
      ride = requestAnimationFrame(go)
    },
    dispose() {
      cancelAnimationFrame(frame)
      frame = -1
      stopRide()
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
      for (const name of stoppers) removeEventListener(name, stopRide)
    },
  }
}
export type Player = ReturnType<typeof createPlayer>
