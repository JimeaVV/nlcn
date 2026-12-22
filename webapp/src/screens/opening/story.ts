// The timeline of the opening, in screens scrolled. Pure functions: the 3D
// scene, the stills and the captions all read the same place.

export const clamp = (x: number, from = 0, to = 1) => Math.min(to, Math.max(from, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from))
  return t * t * (3 - 2 * t)
}

/** Screens to scroll from the first picture to the last. */
export const LENGTH = 5.9
/** Where "next" stops: alley, scan, layers, plates, end. */
export const STOPS = [0, 2.3, 3.95, 4.98, LENGTH] as const

/** Along the alley: 0 at its mouth, 1 at the bowl on the counter. */
export const walk = (s: number) => clamp((s - 0.15) / 1.75)
/** 0: around the bowl is the alley. 1: the bar at the end of it, with depth of field. */
export const surroundings = (path: number) => smooth(0.78, 0.95, path)
/** The camera's perspective closes to none before the bowl is taken apart. */
export const flatten = (path: number) => smooth(0.72, 0.97, path)
/** From the framing the walk ended on to the framing of the layers. */
export const settle = (s: number) => smooth(1.84, 2.2, s)

const keys = [
  [2, 0],
  [2.85, 1],
  [3, 1],
  [3.8, 2],
  [4.3, 2],
  [4.8, 2.44],
  [5.08, 2.47],
  [5.75, 3],
] as const
/** 0 to 1 the scan, 1 to 2 the layers come apart, 2 to 3 they become plates on a bar. */
export function anatomy(s: number): number {
  if (s <= keys[0][0]) return 0
  for (let i = 1; i < keys.length; i++) {
    const [to, value] = keys[i]!
    const [from, before] = keys[i - 1]!
    if (s <= to) return mix(before, value, (s - from) / (to - from))
  }
  return 3
}

export const captions = ['alley', 'scan', 'layers', 'plates', 'end'] as const
export type Caption = (typeof captions)[number]
const windows: Record<Caption, readonly [number, number, number, number]> = {
  alley: [-2, -1, 0.1, 0.46],
  scan: [1.72, 1.98, 2.78, 2.98],
  layers: [3.12, 3.42, 4.28, 4.5],
  plates: [4.62, 4.86, 5.1, 5.28],
  end: [5.42, 5.72, 99, 100],
}
export function visibility(caption: Caption, s: number): number {
  const [a, b, c, d] = windows[caption]
  return smooth(a, b, s) * (1 - smooth(c, d, s))
}

/** The same story in pictures, for when there is no 3D; tool: see ASSETS.md. */
export const stills = ['alley', 'bowl', 'layers', 'plates', 'bar'] as const
const arrivals = [
  [-2, -1],
  [1.2, 1.55],
  [2.9, 3.35],
  [4.4, 4.75],
  [5.15, 5.5],
] as const
/** Opacity of each still over the one before it. */
export function stillOpacity(index: number, s: number) {
  const [from, to] = arrivals[index]!
  return smooth(from, to, s)
}

export interface Motion {
  x: number
  v: number
}
/**
 * Critically damped: reaches the target without passing it, and joins the
 * 100 px jumps of a mouse wheel into one movement. Exact for any dt.
 */
export function follow(motion: Motion, to: number, speed: number, dt: number): boolean {
  const k = Math.exp(-speed * dt)
  const x = motion.x - to
  const c = motion.v + speed * x
  motion.x = to + (x + c * dt) * k
  motion.v = (motion.v - speed * c * dt) * k
  if (Math.abs(motion.x - to) > 0.0004 || Math.abs(motion.v) > 0.002) return true
  motion.x = to
  motion.v = 0
  return false
}
