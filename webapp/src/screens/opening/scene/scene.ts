// Puts the walk and the layers on one canvas. At most one of the two holds its
// textures on the GPU, except while one hands over to the other.
import { LinearSRGBColorSpace, type Material, NoToneMapping, WebGLRenderer } from 'three'
import { canvasDpr } from '../../../app/device'
import { flatten, settle, surroundings, anatomy, walk } from '../story'
import type { Layer } from '../pho'
import { Alley } from './alley'
import { type Anchor, Layers } from './layers'
import { Rig } from './rig'

export interface SceneOptions {
  light: boolean
  calm: boolean
  labels: readonly [string, string, string]
  /** Draw again: something has loaded or changed by itself. */
  wake(): void
  /** Whether the canvas shows the place the page is at; the stills cover for it otherwise. */
  onLive(live: boolean): void
  /** No 3D any more: context lost, a file missing or a machine too slow. */
  onLost(): void
}

export interface Scene {
  /** Returns whether it wants another frame without anybody scrolling. */
  render(s: number, target: number, dt: number, everyFrame: boolean): boolean
  probe(id: Layer): void
  readonly anchors: Partial<Record<Anchor, { x: number; y: number }>>
  readonly open: number
  readonly live: boolean
  dispose(): void
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

export function createScene(host: HTMLElement, options: SceneOptions): Scene {
  const { light, calm, wake } = options
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  gl.autoClear = false
  gl.setClearColor(0, 0)
  // Every shader here writes the colours of the screen itself.
  gl.toneMapping = NoToneMapping
  gl.outputColorSpace = LinearSRGBColorSpace
  if (import.meta.env.PROD) gl.debug.checkShaderErrors = false
  host.append(canvas)

  const rig = new Rig()
  const layers = new Layers(gl, options)
  let alley: Alley | null = null
  let alleyReady = false
  /** Compiled shaders outlive the first alley, so coming back is quick. */
  const compiled = new Set<Material>()
  let live = false
  let closed = false
  let width = 0
  let height = 0
  let share = 1

  const pointer = { x: 0, y: 0 }
  const eased = { x: 0, y: 0 }
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    pointer.x = (event.clientX / innerWidth) * 2 - 1
    pointer.y = 1 - (event.clientY / innerHeight) * 2
    if (calm) wake()
  }
  addEventListener('pointermove', onPointer, { passive: true })

  const lose = (reason?: unknown) => {
    if (closed) return
    if (reason) console.warn('Opening without 3D:', reason)
    options.onLost()
  }
  canvas.addEventListener('webglcontextlost', () => lose('context lost'))

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    gl.setPixelRatio(canvasDpr() * share)
    gl.setSize(width, height, false)
    alley?.resize(canvas.width, canvas.height)
    wake()
  }
  const watcher = new ResizeObserver(resize)
  watcher.observe(canvas)

  function openAlley() {
    const opened = (alley = new Alley(gl, { light, calm }))
    opened.resize(Math.max(2, canvas.width), Math.max(2, canvas.height))
    opened.load(nextFrame).then(() => {
      if (alley !== opened) return
      alleyReady = true
      wake()
      if (!restAsked) loadRest()
    }, lose)
  }
  function closeAlley() {
    if (!alley) return
    for (const material of alley.materials) compiled.add(material)
    alley.dispose()
    alley = null
    alleyReady = false
  }

  let restAsked = false
  function loadRest() {
    restAsked = true
    layers.loadRest(nextFrame).then(wake, lose)
  }
  layers.loadBowl().then(wake, lose)

  // Fewer pixels when a phone cannot keep up; the stills if that is no help.
  let slow = 0
  let counted = -20
  function watchPace(dt: number) {
    if (dt > 0.25 || document.hidden) return
    if (++counted < 0) return
    slow += (dt - slow) * (counted === 0 ? 1 : 0.06)
    if (counted < 45) return
    if (slow > 0.026 && share > 0.6) {
      share *= 0.8
      counted = -15
      resize()
    } else if (slow > 0.09) lose('too slow')
  }

  return {
    anchors: layers.anchors,
    get open() {
      return layers.open
    },
    get live() {
      return live
    },
    render(s, target, dt, everyFrame) {
      if (!width) resize()
      const path = walk(s)
      const around = surroundings(path)
      if (!alley && Math.min(s, target) < 2.65 && (restAsked ? layers.ready : true)) openAlley()
      else if (alley && alleyReady && layers.ready && s > 2.9 && target > 2.9) closeAlley()
      if (!restAsked && target > 2) loadRest()

      const nowLive = width > 0 && layers.bowlReady && (around >= 1 || alleyReady) && (around <= 0 || layers.ready)
      if (nowLive !== live) {
        live = nowLive
        counted = -20
        options.onLive(live)
      }
      if (!live) return false
      if (everyFrame) watchPace(dt)

      const step = Math.min(dt, 0.05)
      const k = calm ? 1 : 1 - Math.exp(-4 * step)
      eased.x += ((calm ? 0 : pointer.x) - eased.x) * k
      eased.y += ((calm ? 0 : pointer.y) - eased.y) * k
      rig.update(path, width / height, eased, step, !calm)
      gl.info.reset()
      const inAlley = around < 1 && alley !== null
      if (inAlley) alley!.render(rig, step, around)
      else {
        gl.setRenderTarget(null)
        gl.clear()
      }
      const moving = layers.render({
        p: anatomy(s),
        settled: settle(s),
        surroundings: around,
        flat: flatten(path),
        rig,
        depth: inAlley ? alley!.depth : null,
        pointer: eased,
        width,
        height,
        dt: step,
      })
      return !calm || moving
    },
    probe(id) {
      if (layers.probe(id)) wake()
    },
    dispose() {
      closed = true
      removeEventListener('pointermove', onPointer)
      watcher.disconnect()
      closeAlley()
      layers.dispose()
      for (const material of compiled) material.dispose()
      gl.dispose()
      gl.forceContextLoss()
      canvas.remove()
    },
  }
}
