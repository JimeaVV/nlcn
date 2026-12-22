// Camera positions of the walk. The frame can shift its subject: `sx` in
// heights of the picture, not widths, so that a still cut from a wider picture
// fits every narrower screen exactly; `sy` in half heights.

export type V3 = [number, number, number]
export interface Pose {
  p: V3
  t: V3
  fov: number
  sx: number
  sy: number
  dof: number
  range: number
}
/** One framing for lying screens, one for standing ones. */
export type Duo = Record<'wide' | 'tall', Pose>

const map3 = (f: (i: 0 | 1 | 2) => number): V3 => [f(0), f(1), f(2)]
const blend = (a: Pose, b: Pose, t: number, tp = t): Pose => {
  const m = (x: number, y: number, k = t) => x + (y - x) * k
  return {
    p: map3((i) => m(a.p[i], b.p[i], tp)),
    t: map3((i) => m(a.t[i], b.t[i])),
    fov: m(a.fov, b.fov),
    sx: m(a.sx, b.sx),
    sy: m(a.sy, b.sy),
    dof: m(a.dof, b.dof),
    range: m(a.range, b.range),
  }
}

/** Standing up to 0.85, lying from 1.25, between them in between. */
export function framed(duo: Duo, aspect: number): Pose {
  const u = Math.min(1, Math.max(0, (aspect - 0.85) / 0.4))
  const pose = blend(duo.tall, duo.wide, u * u * (3 - 2 * u))
  return { ...pose, sx: pose.sx / aspect }
}

// The last one looks down 32 degrees, as the pictures of the layers do.
const look = (distance: number, turn: number): V3 => {
  const down = (32 * Math.PI) / 180
  const flat = Math.cos(down) * distance
  return [1.66 - Math.cos(turn) * flat, 5.32 + Math.sin(turn) * flat, 1.112 + Math.sin(down) * distance]
}
const bowl: V3 = [1.66, 5.32, 1.112]

const poses: readonly [number, Duo][] = [
  [
    0,
    {
      wide: { p: [-0.55, -1.75, 1.42], t: [0.3, 6.5, 2.25], fov: 47, sx: 0.32, sy: 0, dof: 0.35, range: 0.75 },
      tall: { p: [-1.05, 0.15, 1.5], t: [0.98, 6.2, 2.05], fov: 58, sx: 0.03, sy: 0.24, dof: 0.35, range: 0.8 },
    },
  ],
  [
    0.55,
    {
      wide: { p: [0.15, 2.7, 1.5], t: [1.5, 5.6, 1.35], fov: 40, sx: 0.32, sy: 0, dof: 0.6, range: 0.3 },
      tall: { p: [0, 2.9, 1.55], t: [1.5, 5.4, 1.3], fov: 52, sx: 0, sy: 0, dof: 0.6, range: 0.3 },
    },
  ],
  [
    1,
    {
      wide: { p: look(1.45, 0.46), t: bowl, fov: 21, sx: 0.44, sy: -0.2, dof: 1.5, range: 0.12 },
      tall: { p: look(1.5, 0.46), t: bowl, fov: 26, sx: 0, sy: -0.3, dof: 1.4, range: 0.12 },
    },
  ],
]

// Hermite through the three framings; still at both ends.
function between(kind: 'wide' | 'tall', path: number): Pose {
  const [start, middle, end] = [poses[0]![1][kind], poses[1]![1][kind], poses[2]![1][kind]]
  const first = path < 0.55
  const u = first ? path / 0.55 : (path - 0.55) / 0.45
  const [a, b] = first ? [start, middle] : [middle, end]
  const e = first ? u * u * (2 - u) : u + u * u - u * u * u
  const e2 = e * e
  const e3 = e2 * e
  const curve = (from: number, to: number, s: number, f: number) => {
    const speed = (f - s) / 2
    const m0 = first ? 0 : speed
    const m1 = first ? speed : 0
    return (2 * e3 - 3 * e2 + 1) * from + (e3 - 2 * e2 + e) * m0 + (3 * e2 - 2 * e3) * to + (e3 - e2) * m1
  }
  return {
    ...blend(a, b, e),
    p: map3((i) => curve(a.p[i], b.p[i], start.p[i], end.p[i])),
    t: map3((i) => curve(a.t[i], b.t[i], start.t[i], end.t[i])),
  }
}
export const walkPose = (path: number): Duo => ({ wide: between('wide', path), tall: between('tall', path) })
