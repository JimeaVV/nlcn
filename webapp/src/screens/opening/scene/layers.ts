// The bowl, its layers and the weight plates they turn into, from the "Giải
// phẫu món ăn" study. One unit is the radius of the bowl.
import * as THREE from 'three'
import { type Picture as PictureName, pictureFile, reliefFile } from '../assets'
import { type Layer, layers, whole } from '../pho'
import { clamp, mix, smooth } from '../story'
import { bar, disc, type Disc, loadLight } from './metal'
import { backdrop, PITCH, type Picture, plate, scanPlane, steam } from './plates'
import { BOWL, type Rig, toWorld, UNIT } from './rig'
import { compile, texture } from './textures'

/** Springs: broth heavy and slow, herbs light and quick. */
const springs: Record<Layer, readonly [stiffness: number, damping: number, lag: number]> = {
  broth: [58, 11.5, 0.16],
  noodles: [74, 12.5, 0.1],
  beef: [92, 12, 0.05],
  herbs: [112, 11, 0],
}
const heights = {
  tall: { broth: 0.98, noodles: 1.92, beef: 2.84, herbs: 3.46 },
  wide: { broth: 0.78, noodles: 1.5, beef: 2.24, herbs: 2.86 },
}
/** Where a label's line leaves each layer: right edge, and height of its middle. */
const edges: Record<Layer, number> = { broth: 0.93, noodles: 0.86, beef: 0.5, herbs: 0.64 }
const middles: Record<Layer, number> = { broth: -0.03, noodles: 0, beef: 0.05, herbs: 0.12 }
const discAt = 3.42

export type Anchor = Layer | 'bowl'
export interface Look {
  p: number
  /** How much of the walk's framing is left, 1 to 0. */
  settled: number
  surroundings: number
  flat: number
  rig: Rig
  /** The alley's depth while the bowl still stands in it. */
  depth: THREE.Texture | null
  pointer: { x: number; y: number }
  width: number
  height: number
  dt: number
}

export class Layers {
  readonly anchors = {} as Record<Anchor, { x: number; y: number }>
  /** 0 closed, 1 fully apart. */
  open = 0
  bowlReady = false
  ready = false

  private readonly scene = new THREE.Scene()
  private readonly metal = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  private readonly textures = new Set<THREE.Texture>()
  private light: THREE.WebGLRenderTarget | null = null
  /** The metal on its own, antialiased. */
  private target: THREE.WebGLRenderTarget | null = null
  private readonly paste: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private readonly pasteCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly root = new THREE.Group()
  private discs: Disc[] = []
  private rod: THREE.Group | null = null
  private bowl: Picture | null = null
  private kit: { set: Picture; table: Picture; back: Picture; front: Picture; layer: Record<Layer, Picture>; steam: Picture; plane: Picture } | null = null
  private readonly motion = Object.fromEntries(layers.map((id) => [id, { x: 0, v: 0 }])) as Record<Layer, { x: number; v: number }>
  private readonly probes: Partial<Record<Layer, number>> = {}
  private readonly parallax = new THREE.Vector2()
  private time = 0
  private ripple = 0
  private thud = 0
  private shown = false
  private closed = false

  constructor(
    private readonly gl: THREE.WebGLRenderer,
    private readonly options: { light: boolean; calm: boolean; labels: readonly [string, string, string] },
  ) {
    this.camera.position.z = 50
    this.root.rotation.order = 'ZXY'
    this.root.rotation.x = PITCH
    this.metal.add(this.root)
    this.paste = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { t: { value: null }, uOp: { value: 1 } },
        vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform float uOp; void main(){ gl_FragColor=texture2D(t,v)*uOp; }',
      }),
    )
  }

  private async picture(name: PictureName) {
    const map = await texture(pictureFile(name, this.options.light), { mips: true, anisotropy: 2, up: true })
    this.textures.add(map)
    return map
  }
  private async data(name: Exclude<PictureName, 'set' | 'table'>) {
    const map = await texture(reliefFile(name), { mips: true, anisotropy: 2, up: true, grey: true })
    this.textures.add(map)
    return map
  }

  /** The closed bowl, which already stands on the counter in the alley. */
  async loadBowl() {
    const [map, data] = await Promise.all([this.picture('asm'), this.data('asm')])
    if (this.closed) return this.dispose()
    this.bowl = plate(map, data, 10, 'standing')
    const { uniforms } = this.bowl.material
    uniforms['uCut']!.value = 1
    uniforms['uUnit']!.value = UNIT
    toWorld(...BOWL, uniforms['uAt']!.value as THREE.Vector3)
    this.scene.add(this.bowl)
    await compile(this.gl, this.bowl, this.camera)
    this.bowlReady = true
  }

  /** The rest, a piece at a time so that the walk keeps its pace. */
  async loadRest(pause: () => Promise<void>) {
    const { light, labels } = this.options
    const around = light ? 96 : 160
    const [set, table, bowlMap, bowlData] = await Promise.all([this.picture('set'), this.picture('table'), this.picture('bowl'), this.data('bowl')])
    const pairs = await Promise.all(layers.map((id) => Promise.all([this.picture(id), this.data(id)])))
    if (this.closed) return this.dispose()
    for (const map of this.textures) {
      this.gl.initTexture(map)
      await pause()
      if (this.closed) return this.dispose()
    }
    const layer = Object.fromEntries(layers.map((id, i) => [id, plate(...pairs[i]!, 4 + i)])) as Record<Layer, Picture>
    ;(layer.broth.material.uniforms['uTone']!.value as THREE.Color).setRGB(1.24, 0.98, 0.6)
    const kit = (this.kit = {
      set: backdrop(set, [-5.2, 5.2, -2.7, 5.5], 0, light ? 8 : 14),
      table: backdrop(table, [-2.6, 2.6, -1.75, 0.75], 1, light ? 8 : 14),
      back: plate(bowlMap, bowlData, 3),
      front: plate(bowlMap, bowlData, 9, 'front'),
      layer,
      steam: steam(light ? 3 : 4),
      plane: scanPlane(),
    })
    kit.set.material.uniforms['uTop']!.value = 1
    const flat = new THREE.Group()
    flat.add(kit.set, kit.table, kit.back, kit.front, ...Object.values(layer), kit.steam, kit.plane)
    await compile(this.gl, flat, this.camera)

    await document.fonts.load('700 40px Saira', labels.join(''))
    this.light = await loadLight(this.gl)
    await pause()
    if (this.closed) return this.dispose()
    const envMap = this.light.texture
    const macros = [
      [whole.carbs, '#e9d9b4', 0.95],
      [whole.protein, '#c4513f', 0.86],
      [whole.fat, '#e39a2c', 0.66],
    ] as const
    for (const [i, [grams, colour, radius]] of macros.entries()) {
      this.discs.push(disc(labels[i]!, grams, colour, radius, envMap, around))
      await pause()
    }
    this.rod = bar(envMap, light ? 40 : 64)
    this.root.add(this.rod, ...this.discs.map((item) => item.group))
    this.metal.traverse((item) => {
      if (item instanceof THREE.Mesh)
        for (const map of [item.material.map, item.material.bumpMap]) {
          if (map) this.textures.add(map)
        }
    })
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: 4 })
    this.paste.material.uniforms['t']!.value = this.target.texture
    await Promise.all([compile(this.gl, this.metal, this.camera), compile(this.gl, this.paste, this.pasteCamera)])
    if (this.closed) return this.dispose()
    this.scene.add(...flat.children)
    // Once at its smallest, so that no buffer waits for the first real frame.
    this.gl.setRenderTarget(this.target)
    this.gl.render(this.metal, this.camera)
    this.gl.setRenderTarget(null)
    this.ready = true
  }

  /** Lets the light of the scan run through one layer. */
  probe(id: Layer) {
    if (this.options.calm) return false
    this.probes[id] = this.time
    return true
  }

  /** Returns whether anything still moves by itself. */
  render(look: Look): boolean {
    const { gl, camera, bowl, kit, parallax, motion } = this
    const { p, width, height, pointer, rig } = look
    const { calm } = this.options
    if (!bowl) return false
    const dt = Math.min(look.dt, 1 / 30)
    this.time += dt
    const aspect = width / height
    const tall = aspect < 0.9
    const q = clamp(p - 2)

    // How far apart: each layer follows with its own weight.
    const apart = smooth(1.08, 1.92, p)
    let moving = false
    for (const id of layers) {
      const item = motion[id]
      const [stiffness, damping, lag] = springs[id]
      const start = lag * (1 - apart)
      const goal = clamp((apart - start) / (1 - start))
      if (calm) {
        item.x = goal
        item.v = 0
        continue
      }
      for (let i = 0; i < 2; i++) {
        item.v += ((stiffness * (goal - item.x) - damping * item.v) * dt) / 2
        item.x += (item.v * dt) / 2
      }
      if (item.x < 0) {
        if (item.v < -0.35) {
          this.ripple = Math.min(1.6, this.ripple - item.v * 0.9)
          this.thud = Math.min(0.05, this.thud - item.v * 0.018)
        }
        item.x = 0
        item.v *= -0.22
      }
      if (Math.abs(item.v) > 0.002 || Math.abs(goal - item.x) > 0.002) moving = true
    }
    this.ripple *= Math.exp(-1.5 * dt)
    this.thud *= Math.exp(-9 * dt)
    const open = (this.open = Math.max(...layers.map((id) => motion[id].x)))

    // The framing, handed over from the walking camera.
    // Wider phones and tablets: the tower keeps its height, not its width.
    const room = Math.max(1, aspect / 0.5)
    const frames: readonly (readonly [number, number, number])[] = tall
      ? [
          [2.42 * room, 0, 0.62],
          [2.3 * room, 0, 0.5],
          [3.3 * room, 0.56, 2.12],
          [4.6 * aspect, 0, 3.2],
        ]
      : [
          [2.95 * aspect, -0.42 * aspect * 1.35, 0.36],
          [2.72 * aspect, -0.3 * aspect, 0.06],
          [4.75 * aspect, -0.46 * aspect, 1.28],
          [3 * aspect, -0.32 * aspect, 3.36],
        ]
    const step = Math.min(2, Math.floor(p))
    const f = smooth(0, step === 2 ? 0.55 : 1, clamp(p - step))
    const frame = [0, 1, 2].map((i) => mix(frames[step]![i]!, frames[step + 1]![i]!, f)) as [number, number, number]
    // Never past the edge of the painted alley.
    frame[0] = Math.min(frame[0], 10.2)
    frame[1] = clamp(frame[1], frame[0] / 2 - 5.2, 5.2 - frame[0] / 2)
    frame[2] = clamp(frame[2], frame[0] / aspect / 2 - 2.7, 5.5 - frame[0] / aspect / 2)
    const from = rig.bowl()
    const zoomFrom = (from.unit * width) / 2
    const zoomTo = width / frame[0]
    const zoom = Math.exp(mix(Math.log(zoomFrom), Math.log(zoomTo), look.settled))
    const x = mix((from.x * width) / 2, -frame[1] * zoomTo, look.settled)
    const y = mix((from.y * height) / 2, -frame[2] * zoomTo, look.settled)
    camera.left = -width / 2
    camera.right = width / 2
    camera.top = height / 2
    camera.bottom = -height / 2
    camera.zoom = zoom
    camera.position.x = -x / zoom
    camera.position.y = -y / zoom + this.thud * Math.sin(this.time * 55)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const viewHeight = height / zoom

    if (calm) parallax.set(0, 0)
    else {
      const k = 1 - Math.exp(-5 * dt)
      parallax.x += (pointer.x * 0.055 * look.flat - parallax.x) * k
      parallax.y += (pointer.y * 0.028 * look.flat - parallax.y) * k
    }
    const spotX = camera.position.x + (pointer.x * width) / 2 / zoom
    const spotY = camera.position.y + (pointer.y * height) / 2 / zoom
    const lit = (item: Picture, lo = 9, hi = 9) => {
      const u = item.material.uniforms
      ;(u['uPar']!.value as THREE.Vector2).copy(parallax)
      ;(u['uSpot']!.value as THREE.Vector2).set(spotX - item.position.x, spotY - item.position.y)
      u['uTime']!.value = this.time
      u['uLo']!.value = lo
      u['uHi']!.value = hi
      return u
    }

    // Scan: a plane of light goes down and leaves the inside visible, a second
    // one brings the surface back.
    const scan = clamp(p)
    const scanning = kit !== null && scan > 0.02 && scan < 0.995
    const lo = scanning ? mix(0.62, -0.86, smooth(0.02, 0.6, scan)) : 9
    const hi = scanning ? mix(0.64, -0.86, smooth(0.52, 0.99, scan)) : 9
    const closedness = 1 - smooth(0, 0.07, open)
    {
      const u = lit(bowl, lo, hi)
      u['uOp']!.value = closedness
      u['uFlat']!.value = look.flat
      ;(u['uWalk']!.value as THREE.Matrix4).multiplyMatrices(rig.camera.projectionMatrix, rig.camera.matrixWorldInverse)
      ;(u['uRight']!.value as THREE.Vector3).copy(rig.right)
      ;(u['uAhead']!.value as THREE.Vector3).copy(rig.ahead)
      u['uDepth']!.value = look.depth
      u['uHide']!.value = look.depth && look.flat < 0.5 ? 1 : 0
      gl.getDrawingBufferSize(u['uRes']!.value as THREE.Vector2)
      bowl.visible = closedness > 0.003
    }

    if (kit) {
      const gather = smooth(0, 0.42, q)
      const lifts = tall ? heights.tall : heights.wide
      if (apart > 0.985 && q < 0.02 && !this.shown) {
        this.shown = true
        if (!calm) layers.forEach((id, i) => (this.probes[id] = this.time + 0.15 + (3 - i) * 0.28))
      }
      if (apart < 0.5) this.shown = false
      layers.forEach((id, i) => {
        const item = kit.layer[id]
        const at = motion[id].x
        const bob = calm ? 0 : Math.sin(this.time * 0.8 + middles[id] * 40) * 0.012 * clamp(at)
        const gathered = discAt + (i - 1.5) * 0.16 - middles[id]
        item.position.y = mix(lifts[id] * at + bob, gathered, gather)
        item.scale.set(mix(1, 0.92, gather), mix(1, 0.72, gather), 1)
        const opacity = smooth(0, 0.05, at) * (1 - smooth(0.24, 0.42, q))
        const since = this.time - (this.probes[id] ?? -9)
        let from = 9
        let to = 9
        if (since > -2 && since < 2.7) {
          moving = true
          if (since > 0) {
            from = mix(0.6, -0.86, smooth(0, 1.05, since))
            to = mix(0.62, -0.86, smooth(1.35, 2.6, since))
          }
        }
        if (gather > 0.01) {
          from = mix(0.6, -0.9, smooth(0, 0.16, q))
          to = 9
        }
        const inScan = scanning && open < 0.01
        const u = inScan ? lit(item, lo, hi) : lit(item, from, to)
        if (inScan) item.position.y = 0
        u['uOp']!.value = inScan ? 1 : opacity
        u['uRip']!.value = id === 'broth' ? this.ripple : 0
        item.visible = inScan || opacity > 0.003
      })
      lit(kit.back, lo, hi)
      lit(kit.front, lo, hi)
      kit.back.visible = look.surroundings > 0.99
      kit.front.visible = open > 0.002
      kit.plane.visible = scanning
      kit.plane.material.uniforms['uOp']!.value = smooth(0.02, 0.1, scan) * (1 - smooth(0.54, 0.62, scan))
      kit.plane.position.y = lo * Math.cos(PITCH)

      const s = kit.set.material.uniforms
      const t = kit.table.material.uniforms
      s['uOp']!.value = look.surroundings
      t['uOp']!.value = smooth(0.2, 1, look.surroundings)
      s['uDim']!.value = mix(mix(0.56, 0.62, smooth(0, 1, p)), 0.34, smooth(1.1, 1.8, p) * 0.8) * mix(1, 0.9, q)
      t['uDim']!.value = mix(1, 0.7, smooth(1.1, 2, p))
      s['uBlur']!.value = (1 - look.surroundings) * 0.012 + smooth(1, 2, p) * 0.006 + q * 0.004
      ;(s['uPar']!.value as THREE.Vector2).set(parallax.x * 0.1, parallax.y * 0.1)
      kit.set.visible = look.surroundings > 0.002
      kit.table.visible = kit.set.visible && camera.position.y - viewHeight / 2 < 0.8
      const cloud = (1 - smooth(1.2, 1.8, p)) * smooth(0.3, 1, look.surroundings)
      kit.steam.material.uniforms['uTime']!.value = calm ? 14 : this.time + 10
      kit.steam.material.uniforms['uOp']!.value = cloud
      kit.steam.position.set(parallax.x * -1.2, 0.06, 0)
      kit.steam.visible = cloud > 0.01
    }

    gl.setRenderTarget(null)
    gl.render(this.scene, camera)
    if (kit && this.target && q > 0.16) this.renderMetal(q, tall)

    const toX = (at: number) => (at - camera.position.x) * zoom + width / 2
    const toY = (at: number) => height / 2 - (at - camera.position.y) * zoom
    for (const id of layers) this.anchors[id] = { x: toX(edges[id]), y: toY((kit?.layer[id].position.y ?? 0) + middles[id]) }
    this.anchors.bowl = { x: toX(1.02), y: toY(0.1) }
    return moving || this.thud > 0.001
  }

  private renderMetal(q: number, tall: boolean) {
    const { gl, root, discs, camera } = this
    const target = this.target!
    const size = gl.getDrawingBufferSize(new THREE.Vector2())
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
    const roll = smooth(0.62, 0.96, q)
    const join = smooth(0.48, 0.68, q)
    const total = discs.reduce((sum, item) => sum + item.height, 0) + 0.02
    root.position.set(mix(0, tall ? -0.05 : 0.42, roll), discAt + (tall ? mix(-0.3, 0.2, roll) : mix(0, -0.12, roll)), 5)
    root.rotation.z = (-roll * Math.PI) / 2
    root.scale.setScalar(tall ? mix(1, 0.92, roll) : 1)
    let y = -total / 2
    discs.forEach((item, i) => {
      const grown = smooth(0.18 + i * 0.035, 0.4 + i * 0.035, q)
      item.group.position.y = y + item.height / 2 + (i - 1) * (1 - join) * 0.34
      y += item.height + 0.01
      const across = mix(0.86, 1, grown)
      item.group.scale.set(across, Math.max(0.02, grown), across)
      item.group.rotation.y = (1 - smooth(0.18, 0.7, q)) * (7 + i) + 2.2 + i * 1.1 + this.parallax.x * 3
      item.group.visible = grown > 0.01
    })
    this.rod!.position.y = mix(-6.2, -total / 2 - 0.004, smooth(0.5, 0.7, q))
    this.rod!.visible = q > 0.5
    gl.setRenderTarget(target)
    gl.clear()
    gl.render(this.metal, camera)
    gl.setRenderTarget(null)
    gl.render(this.paste, this.pasteCamera)
  }

  dispose() {
    this.closed = true
    this.ready = this.bowlReady = false
    for (const scene of [this.scene, this.metal]) {
      scene.traverse((item) => {
        if (!(item instanceof THREE.Mesh)) return
        item.geometry.dispose()
        ;(item.material as THREE.Material).dispose()
      })
      scene.clear()
    }
    this.paste.geometry.dispose()
    this.paste.material.dispose()
    this.light?.dispose()
    this.target?.dispose()
    for (const map of this.textures) map.dispose()
  }
}
