// The alley, from the "Hẻm Sài Gòn" study: lamps baked in six groups, a wet
// ground that mirrors, bloom and depth of field. Draws to the canvas; the bowl
// is drawn over it by layers.ts.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { alleyFiles, file } from '../assets'
import { menu } from '../pho'
import { mix, smooth } from '../story'
import meta from './meta.json'
import { BOWL, type Rig, toWorld } from './rig'
import * as S from './shaders'
import { bitmap, compile, texture } from './textures'

type Uniforms = Record<string, THREE.IUniform>
const groups = ['stall', 'red', 'jade', 'gym', 'win', 'amb'] as const
type Group = (typeof groups)[number]
const lampColour: Record<Group, THREE.Vector3Tuple> = {
  stall: [1, 0.95, 0.86],
  red: [1.25, 0.1875, 0.06875],
  jade: [0.297, 1.35, 0.918],
  gym: [1.44, 1.8, 1.674],
  win: [1.3, 0.91, 0.52],
  amb: [0.028, 0.072, 0.066],
}
/** Lamps that light the wet air: place, softness, colour, strength, group. */
const halos: readonly [number, number, number, number, number, number, number, number, Group][] = [
  [1.16, 2.5, 4.5, 0.05, 1, 0.13, 0.05, 0.03, 'red'],
  [1.1, 4.9, 2.45, 0.12, 1, 0.94, 0.8, 0.026, 'stall'],
  [0, 31, 3.5, 6, 0.55, 1, 0.86, 0.5, 'amb'],
  [-2.4, 12.5, 2.4, 0.3, 0.7, 1, 0.9, 0.02, 'gym'],
  [-0.62, 9.85, 3.65, 0.08, 0.2, 1, 0.68, 0.012, 'jade'],
  [1.42, 7.85, 4.4, 0.05, 1, 0.12, 0.05, 0.012, 'red'],
  [-1.42, 5.95, 4.4, 0.05, 0.2, 1, 0.68, 0.012, 'jade'],
  [-1.2, 1.5, 2.6, 0.03, 1, 0.75, 0.45, 0.008, 'win'],
]

/** A 4 x 3 sheet of tiling materials as a texture array. */
async function sheet(url: string, anisotropy: number, pause: () => Promise<void>) {
  const image = await bitmap(url)
  const size = image.width / 4
  const data = new Uint8Array(size * size * 4 * 12)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  for (let i = 0; i < 12; i++) {
    context.drawImage(image, (i % 4) * size, Math.floor(i / 4) * size, size, size, 0, 0, size, size)
    data.set(context.getImageData(0, 0, size, size).data, i * size * size * 4)
    if (i % 4 === 3) await pause()
  }
  image.close()
  const array = new THREE.DataArrayTexture(data, size, size, 12)
  array.wrapS = array.wrapT = THREE.RepeatWrapping
  array.minFilter = THREE.LinearMipmapLinearFilter
  array.magFilter = THREE.LinearFilter
  array.generateMipmaps = true
  array.anisotropy = anisotropy
  array.needsUpdate = true
  return array
}

export interface AlleyOptions {
  light: boolean
  calm: boolean
}

export class Alley {
  readonly scene = new THREE.Scene()
  /** Where the bowl's picture finds out what stands in front of it. */
  depth: THREE.DepthTexture | null = null
  readonly materials = new Set<THREE.ShaderMaterial>()

  private readonly uniforms: Uniforms
  private readonly own: Uniforms = {}
  private readonly mirrorCamera = new THREE.PerspectiveCamera()
  private readonly unmirrored: THREE.Object3D[] = []
  private readonly weather: THREE.Object3D[] = []
  private readonly textures = new Set<THREE.Texture>()
  private readonly targets: (THREE.WebGLRenderTarget | THREE.WebGLCubeRenderTarget)[] = []
  private readonly downs: THREE.WebGLRenderTarget[] = []
  private readonly ups: THREE.WebGLRenderTarget[] = []
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly passes: { down: THREE.ShaderMaterial; up: THREE.ShaderMaterial; final: THREE.ShaderMaterial }
  private world!: THREE.ShaderMaterial
  private ground!: THREE.ShaderMaterial
  private signs!: THREE.ShaderMaterial
  private readonly picture: THREE.WebGLRenderTarget
  private readonly mirror: THREE.WebGLRenderTarget
  private time = 0
  private frame = 0
  private closed = false

  constructor(
    private readonly gl: THREE.WebGLRenderer,
    private readonly options: AlleyOptions,
  ) {
    const { light } = options
    const empty = new THREE.CubeTexture()
    const dot = document.createElement('canvas')
    dot.width = dot.height = 1
    empty.images = [dot, dot, dot, dot, dot, dot]
    empty.needsUpdate = true
    this.textures.add(empty)
    this.uniforms = {
      uG: { value: groups.map(() => new THREE.Vector3()) },
      uEye: { value: new THREE.Vector3() },
      uTime: { value: 3.2 },
      uPower: { value: 1 },
      uStall: { value: 1 },
      uHP: { value: halos.map(([x, y, z, soft]) => new THREE.Vector4(x, y, z, soft)) },
      uHC: { value: halos.map(([, , , , r, g, b, k]) => new THREE.Vector3(r, g, b).multiplyScalar(k)) },
      uHN: { value: light ? 6 : 8 },
      uFog: { value: new THREE.Vector3(0.0062, 0.0185, 0.0172) },
      uHaze: { value: 0.8 },
      cStall: { value: empty },
      cGym: { value: empty },
      cAlley: { value: empty },
      uEnv: { value: 0 },
    }

    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const
    this.picture = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: light ? 2 : 4 })
    this.picture.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { ...half, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    this.targets.push(this.picture, this.mirror)
    for (let i = 0; i < (light ? 5 : 6); i++) {
      this.downs.push(new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }))
      this.ups.push(new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }))
    }
    this.targets.push(...this.downs, ...this.ups)

    const pass = (fragmentShader: string, own: Uniforms) =>
      this.keep(
        new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.fsVert, fragmentShader, uniforms: own, depthTest: false, depthWrite: false }),
      )
    const slot = (value: unknown = null) => ({ value })
    this.passes = {
      down: pass(S.downFrag, { t: slot(), px: slot(new THREE.Vector2()), first: slot(0) }),
      up: pass(S.upFrag, { t: slot(), base: slot(), px: slot(new THREE.Vector2()), k: slot(0.55) }),
      final: pass(S.finalFrag, {
        t: slot(),
        bloom: slot(),
        half1: slot(),
        half2: slot(),
        tD: slot(),
        res: slot(new THREE.Vector2()),
        uTime: slot(0),
        uBloom: slot(0.13),
        uDof: slot(0),
        uFocus: slot(4),
        uRange2: slot(0.3),
        uNear: slot(0.03),
        uFar: slot(160),
        uExp: slot(1.32),
        uGrain: slot(0.022),
        uVig: slot(0.5),
        uFade: slot(0),
        uFadeC: slot(new THREE.Vector3(0.012, 0.04, 0.034)),
      }),
    }
  }

  private keep(material: THREE.ShaderMaterial) {
    this.materials.add(material)
    return material
  }

  private material(fragmentShader: string, vertexShader: string, own: Uniforms = {}, more: Partial<THREE.ShaderMaterialParameters> = {}) {
    return this.keep(
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...this.uniforms, ...own }, vertexShader, fragmentShader, ...more }),
    )
  }

  /** Resolves once the first picture can be drawn without a hitch. `pause` lets a frame through between two heavy steps. */
  async load(pause: () => Promise<void>) {
    const { light, calm } = this.options
    const files = alleyFiles(light)
    const sharp = Math.min(light ? 4 : 8, this.gl.capabilities.getMaxAnisotropy())
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [model, colour, relief, mask, lightA, lightB, signs] = await Promise.all([
      file(files.alley)
        .then((blob) => blob.arrayBuffer())
        .then((data) => loader.parseAsync(data, '')),
      sheet(files.colour, sharp, pause),
      sheet(files.relief, sharp, pause),
      sheet(files.mask, 2, pause),
      texture(files.lightA, { mips: true }),
      texture(files.lightB, { mips: true }),
      texture(files.signs, { mips: true, anisotropy: sharp }),
      document.fonts.load('700 40px Saira', 'Cơm tấm 0123'),
    ])
    for (const item of [colour, relief, mask, lightA, lightB, signs]) this.textures.add(item)
    for (const item of [colour, relief, mask, lightA, lightB, signs]) {
      if (this.closed) return this.dispose()
      this.gl.initTexture(item)
      await pause()
    }
    if (this.closed) return this.dispose()

    Object.assign(this.own, {
      tAlb: { value: colour },
      tNr: { value: relief },
      tMsk: { value: mask },
      tA: { value: lightA },
      tB: { value: lightB },
      tRef: { value: this.mirror.texture },
      uRefM: { value: new THREE.Matrix4() },
      uMirror: { value: 0 },
      uRefOn: { value: 0 },
      uWet: { value: 1 },
      uRain: { value: calm ? 0 : 1 },
      uReveal: { value: 1 },
    } satisfies Uniforms)
    const { own } = this
    this.world = this.material(S.worldFrag, S.worldVert, { ...own, uGround: { value: 0 } }, { side: THREE.DoubleSide })
    this.ground = this.material(S.worldFrag, S.worldVert, { ...own, uGround: { value: 1 } })
    this.signs = this.material(
      S.signFrag,
      S.worldVert,
      { ...own, tMap: { value: signs }, uLive: { value: 0 }, uFlick: { value: 1 } },
      { transparent: true, polygonOffset: true, polygonOffsetFactor: -1 },
    )

    model.scene.updateMatrixWorld(true)
    const meshes: THREE.Mesh[] = []
    model.scene.traverse((item) => {
      if (item instanceof THREE.Mesh) meshes.push(item)
    })
    for (const mesh of meshes) {
      const name = mesh.name || mesh.parent!.name
      // The barbell of the gym further on, and the empty water tank's water.
      if (/^(bar|clip|p1|gymboard|water)/.test(name)) {
        mesh.geometry.dispose()
        continue
      }
      this.scene.attach(mesh)
      mesh.frustumCulled = false
      if (name === 'ground') {
        mesh.material = this.ground
        this.unmirrored.push(mesh)
      } else if (name === 'signs') {
        mesh.material = this.signs
        mesh.renderOrder = 1
      } else if (/^(slot\d|total)$/.test(name)) {
        this.display(name, mesh)
      } else if (name === 'tank') {
        mesh.material = this.material(
          S.glassFrag,
          S.worldVert,
          { uRefM: own['uRefM']!, uReveal: own['uReveal']!, uWater: { value: 0 } },
          { transparent: true, depthWrite: false, side: THREE.DoubleSide },
        )
        mesh.renderOrder = 3
        this.unmirrored.push(mesh)
      } else {
        mesh.material = this.world
        if (name.startsWith('arm')) this.unmirrored.push(mesh)
      }
    }
    const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 16, 10), this.material(S.skyFrag, S.simpleVert, {}, { side: THREE.BackSide, depthWrite: false }))
    sky.renderOrder = -5
    sky.frustumCulled = false
    this.scene.add(sky)
    this.addWeather()
    this.lamps(1)

    // Shaders are built by the driver's own threads where it can, so that the
    // still picture and its text keep scrolling.
    this.quad.material = this.passes.down
    const passes = Object.values(this.passes).map((material) => new THREE.Mesh(this.quad.geometry, material))
    await Promise.all([
      compile(this.gl, this.scene, this.mirrorCamera),
      ...passes.map((mesh) => compile(this.gl, mesh, this.flat)),
    ])
    if (this.closed) return this.dispose()
    await this.photographSurroundings(pause)
    if (this.closed) return this.dispose()
    this.depth = this.picture.depthTexture
  }

  /** The strip along the counter: dishes and their kcal, from the app's own table. */
  private display(name: string, mesh: THREE.Mesh) {
    const wide = name === 'total'
    const canvas = document.createElement('canvas')
    canvas.width = wide ? 992 : 672
    canvas.height = 160
    const context = canvas.getContext('2d')!
    context.fillStyle = '#0c1513'
    context.fillRect(0, 0, canvas.width, canvas.height)
    const write = (text: string, x: number, size: number, colour: string, align: CanvasTextAlign) => {
      context.font = `condensed 700 ${size}px Saira, sans-serif`
      context.textAlign = align
      context.fillStyle = colour
      context.fillText(text, x, 80 + size * 0.36)
    }
    const dish = wide ? null : menu[Number(name.slice(4)) as 0 | 1 | 2 | 3]
    if (dish) {
      write(dish.name, 24, 92, '#effbf5', 'left')
      write(String(dish.kcal), canvas.width - 24, 124, '#7cf3cf', 'right')
    } else {
      write('MacroRunner', 30, 104, '#effbf5', 'left')
      write('kcal', canvas.width - 30, 104, '#ff5a3a', 'right')
    }
    const map = new THREE.CanvasTexture(canvas)
    map.flipY = false
    map.anisotropy = 4
    this.textures.add(map)
    mesh.material = this.material(
      S.signFrag,
      S.worldVert,
      {
        tA: { value: null },
        tB: { value: null },
        uRefM: { value: new THREE.Matrix4() },
        uReveal: { value: 1 },
        uMirror: { value: 0 },
        tMap: { value: map },
        uLive: { value: 1 },
        uFlick: { value: 1 },
      },
      { transparent: true, polygonOffset: true, polygonOffsetFactor: -2 },
    )
    mesh.renderOrder = 1
  }

  private addWeather() {
    const { light, calm } = this.options
    const count = light ? 420 : 900
    const plane = new THREE.PlaneGeometry(1, 1)
    const instanced = (instances: number) => {
      const geometry = new THREE.InstancedBufferGeometry()
      geometry.index = plane.index
      geometry.setAttribute('position', plane.getAttribute('position'))
      geometry.setAttribute('uv', plane.getAttribute('uv'))
      geometry.instanceCount = instances
      return geometry
    }
    const over = {
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
    } as const

    const drops = instanced(count)
    drops.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => Math.random()), 4))
    const rain = new THREE.Mesh(drops, this.material(S.rainFrag, S.rainVert, { uLen: { value: 0.3 } }, over))
    rain.renderOrder = 6
    rain.visible = !calm

    // From the bowl, the two pots, the drain and the condenser.
    const puffs: number[][] = []
    for (let i = 0; i < 5; i++) puffs.push([BOWL[0], BOWL[1], BOWL[2] - 0.016, 0.09, 0.16, i / 5, 0.3, 0.6])
    for (const [y, size] of [[4.6, 0.3], [3.98, 0.25]] as const)
      for (let i = 0; i < 5; i++) puffs.push([3.42, y, 1.42, size, 0.13, i / 5 + size, 0.85, 0.5])
    for (let i = 0; i < 4; i++) puffs.push([0.1, 7.9, 0, 0.5, 0.09, i / 4, 1.7, 0.17])
    for (let i = 0; i < 3; i++) puffs.push([-1.3, -0.2 + i * 0.05, 3.2, 0.45, 0.1, i / 3, -0.9, 0.12])
    const cloud = instanced(puffs.length)
    cloud.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap((puff) => puff.slice(0, 4))), 4))
    cloud.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap((puff) => puff.slice(4))), 4))
    const steam = new THREE.Mesh(cloud, this.material(S.steamFrag, S.steamVert, {}, over))
    steam.renderOrder = 5

    for (const mesh of [rain, steam]) {
      mesh.frustumCulled = false
      this.scene.add(mesh)
      this.unmirrored.push(mesh)
    }
    this.weather.push(rain)

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.36),
      this.material(S.shadowFrag, S.simpleVert, {}, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
    )
    shadow.rotation.x = -Math.PI / 2
    toWorld(BOWL[0], BOWL[1], 0.9972, shadow.position)
    this.unmirrored.push(shadow)
    this.scene.add(shadow)
  }

  private lamps(flicker: number) {
    const strength = this.uniforms['uG']!.value as THREE.Vector3[]
    groups.forEach((group, i) => {
      strength[i]!.set(...lampColour[group]).multiplyScalar(meta.lm[group] * (group === 'red' ? flicker : 1))
    })
    if (this.signs) this.signs.uniforms['uFlick']!.value = flicker
  }

  /** Reflections in steel and glaze: the alley seen from three places. */
  private async photographSurroundings(pause: () => Promise<void>) {
    const { gl, uniforms, own } = this
    const places: [string, THREE.Vector3Tuple][] = [
      ['cAlley', [0, 1.6, 1.9]],
      ['cStall', [1.1, 4.8, 1.55]],
      ['cGym', [-1.9, 12.3, 1.5]],
    ]
    const shown = this.weather.map((item) => item.visible)
    for (const item of this.weather) item.visible = false
    const seen: [string, THREE.Texture][] = []
    for (const [name, place] of places) {
      const target = new THREE.WebGLCubeRenderTarget(this.options.light ? 128 : 256, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      })
      this.targets.push(target)
      const camera = new THREE.CubeCamera(0.05, 120, target)
      toWorld(...place, camera.position)
      camera.updateMatrixWorld(true)
      ;(uniforms['uEye']!.value as THREE.Vector3).set(...place)
      gl.autoClear = true
      camera.update(gl, this.scene)
      gl.autoClear = false
      seen.push([name, target.texture])
      await pause()
      if (this.closed) return
    }
    for (const [name, map] of seen) uniforms[name]!.value = map
    uniforms['uEnv']!.value = 1
    own['uRefOn']!.value = 1
    this.weather.forEach((item, i) => (item.visible = shown[i]!))
  }

  resize(width: number, height: number) {
    this.picture.setSize(width, height)
    const share = this.options.light ? 0.4 : 0.5
    this.mirror.setSize(Math.ceil(width * share), Math.ceil(height * share))
    this.downs.forEach((down, i) => {
      const step = 2 ** (i + 1)
      down.setSize(Math.max(2, Math.ceil(width / step)), Math.max(2, Math.ceil(height / step)))
      this.ups[i]!.setSize(down.width, down.height)
    })
    ;(this.passes.final.uniforms['res']!.value as THREE.Vector2).set(width, height)
    this.frame = 0
  }

  private pass(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material
    this.gl.setRenderTarget(target)
    this.gl.render(this.quad, this.flat)
  }

  /** `closeness` 0 to 1: how far the bowl has taken over the picture. */
  render(rig: Rig, dt: number, closeness: number) {
    const { gl, own, uniforms, mirrorCamera } = this
    const { calm, light } = this.options
    const { camera, pose } = rig
    this.time += dt
    if (!calm) {
      uniforms['uTime']!.value = this.time
      const cycle = this.time % 13
      this.lamps(cycle > 11.2 && cycle < 11.75 && Math.sin(cycle * 190) > 0 ? 0.3 : 1)
    }
    const eye = uniforms['uEye']!.value as THREE.Vector3
    eye.copy(rig.eye)

    // The wet ground, on phones every other frame.
    if (!light || this.frame % 2 === 0) {
      mirrorCamera.position.copy(camera.position).setY(-camera.position.y)
      const forward = camera.getWorldDirection(new THREE.Vector3())
      forward.y *= -1
      mirrorCamera.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      mirrorCamera.up.y *= -1
      mirrorCamera.lookAt(mirrorCamera.position.clone().add(forward))
      mirrorCamera.updateMatrixWorld()
      mirrorCamera.projectionMatrix.copy(camera.projectionMatrix)
      mirrorCamera.projectionMatrix.elements[8]! *= -1
      mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert()
      ;(own['uRefM']!.value as THREE.Matrix4)
        .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(mirrorCamera.projectionMatrix)
        .multiply(mirrorCamera.matrixWorldInverse)
      const shown = this.unmirrored.map((item) => item.visible)
      for (const item of this.unmirrored) item.visible = false
      eye.z *= -1
      own['uMirror']!.value = 1
      own['tRef']!.value = null
      gl.setRenderTarget(this.mirror)
      gl.clear()
      gl.render(this.scene, mirrorCamera)
      own['tRef']!.value = this.mirror.texture
      own['uMirror']!.value = 0
      eye.z *= -1
      this.unmirrored.forEach((item, i) => (item.visible = shown[i]!))
    }
    this.frame++

    gl.setRenderTarget(this.picture)
    gl.clear()
    gl.render(this.scene, camera)

    const { down, up, final } = this.passes
    this.downs.forEach((target, i) => {
      const from = i > 0 ? this.downs[i - 1]! : this.picture
      down.uniforms['t']!.value = from.texture
      ;(down.uniforms['px']!.value as THREE.Vector2).set(1 / from.width, 1 / from.height)
      down.uniforms['first']!.value = i > 0 ? 0 : 0.35
      this.pass(down, target)
    })
    let last = this.downs.at(-1)!
    for (let i = this.downs.length - 2; i >= 0; i--) {
      up.uniforms['t']!.value = last.texture
      up.uniforms['base']!.value = this.downs[i]!.texture
      ;(up.uniforms['px']!.value as THREE.Vector2).set(1 / last.width, 1 / last.height)
      this.pass(up, this.ups[i]!)
      last = this.ups[i]!
    }
    const f = final.uniforms
    f['t']!.value = this.picture.texture
    f['bloom']!.value = last.texture
    f['half1']!.value = this.downs[0]!.texture
    f['half2']!.value = this.downs[1]!.texture
    f['tD']!.value = this.picture.depthTexture
    f['uFocus']!.value = rig.distance
    f['uRange2']!.value = mix(pose.range, 0.03, closeness)
    f['uDof']!.value = mix(pose.dof, 4, closeness)
    f['uTime']!.value = calm ? 0 : this.time
    f['uVig']!.value = mix(0.5, 0, closeness)
    f['uFade']!.value = smooth(0, 0.8, closeness) * 0.85
    this.pass(final, null)
  }

  /** Frees the GPU. Materials are left to the caller: while they live, a second alley needs no compiling. */
  dispose() {
    this.closed = true
    this.depth = null
    this.scene.traverse((item) => {
      if (item instanceof THREE.Mesh) item.geometry.dispose()
    })
    this.scene.clear()
    this.quad.geometry.dispose()
    for (const target of this.targets) target.dispose()
    this.picture.depthTexture?.dispose()
    for (const map of this.textures) map.dispose()
  }
}
