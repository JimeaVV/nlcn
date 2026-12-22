import {
  AmbientLight,
  BoxGeometry,
  Color,
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  Group,
  HalfFloatType,
  ImageBitmapLoader,
  LinearFilter,
  type Material,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  NoColorSpace,
  type Object3D,
  OrthographicCamera,
  PMREMGenerator,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  type WebGLRenderer,
  WebGLRenderer as Renderer,
} from 'three'
import { canvasDpr, isLight } from '../../app/device'
import { isCalm } from '../../app/preferences'
import { type Tile, tileUrl } from '../../slices/tiles'
import { type Core, tilt, turn } from './core'
import alley from './env.webp'

export interface View {
  core: Core
  /** The canvas, the stack's side and the room under its foot, in CSS pixels. */
  width: number
  height: number
  side: number
  foot: number
  frame: 'target' | 'over' | 'unset' | 'none'
  /** A slab or a row to light up. */
  focus: string | null
}

const cosTilt = Math.cos(tilt)

const vertexShader = /* glsl */ `
varying vec3 vP, vN, vS;
void main() {
  vP = position;
  vN = normal;
  vS = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

// A cut face: the picture of the food, relief taken from its brightness, warm
// light on the right face and the tint of the theme on the left one.
const fragmentShader = /* glsl */ `
precision highp float;
varying vec3 vP, vN, vS;
uniform sampler2D uTile;
uniform float uSize, uSeed, uWet, uDim, uFit, uScan, uFocus;
uniform vec3 uWarm, uCool;
vec2 mirror(vec2 u) { return 1. - abs(1. - mod(u, 2.)); }
void main() {
  vec3 p = (vP + .5) * vS;
  float side = step(.5, abs(vN.x)), top = step(.5, vN.y), h = vS.y;
  vec2 uv, q;
  if (top > .5) {
    uv = p.xz / uSize + uSeed;
    q = vec2(min(p.x, vS.x - p.x), min(p.z, vS.z - p.z));
  } else {
    float a = side > .5 ? p.z : p.x;
    uv = vec2(a / uSize + uSeed * 1.7 + side * .37, uFit > .5 ? p.y / h : p.y / uSize + uSeed);
    q = vec2(min(a, (side > .5 ? vS.z : vS.x) - a), min(p.y, h - p.y));
  }
  vec2 m = mirror(uv);
  vec3 c = texture2D(uTile, m).rgb;
  const vec3 third = vec3(.33);
  float e = 2.2 / 384., l = dot(c, third);
  vec2 g = vec2(l - dot(texture2D(uTile, m + vec2(e, 0.)).rgb, third), l - dot(texture2D(uTile, m + vec2(0., e)).rgb, third)) * 6.;
  vec3 light = mix(uWarm * (1.04 + g.x * .6 + g.y * .5), mix(vec3(.42, .46, .45), uCool, .5) * (.82 - g.x * .5 + g.y * .4), side);
  if (top > .5) light = vec3(1.12, 1.1, 1.02);
  vec3 o = c * light;
  if (top < .5) {
    o *= smoothstep(0., min(7., h * .45), p.y) * .5 + .5;
    o += c * smoothstep(1.6, .2, h - p.y) * step(4., h) * .55 * mix(uWarm, uCool, side);
  } else o += smoothstep(1.8, .3, min(q.x, q.y)) * .1 * uWarm;
  o *= 1. - .22 * smoothstep(2.4, .4, q.x) * (1. - top);
  o += pow(clamp(l * 1.15 + g.y * .7, 0., 1.), 6.) * uWet * .35 * mix(uWarm, uCool, side);
  // A new slice is read from top to bottom before it takes its colours.
  float on = step(uScan, 1.);
  vec3 plain = uCool * (.16 + pow(l, 1.6) * .9);
  o = mix(o, plain, smoothstep(uScan - .02, uScan, p.y / h) * on);
  o += uCool * smoothstep(1.6, 0., abs(p.y - uScan * h)) * on * .8;
  gl_FragColor = vec4(o * uDim + uCool * uFocus * .16, 1.);
}`

const wet: readonly Tile[] = ['nuoc', 'uong', 'mo', 'sot', 'bo', 'trung', 'soi']

const tiles = new Map<Tile, Promise<Texture>>()
function loadTile(tile: Tile): Promise<Texture> {
  let texture = tiles.get(tile)
  if (!texture) {
    texture = new TextureLoader().loadAsync(tileUrl(tile)).then((loaded) => {
      loaded.colorSpace = NoColorSpace
      loaded.anisotropy = 4
      return loaded
    })
    texture.catch(() => tiles.delete(tile))
    tiles.set(tile, texture)
  }
  return texture
}

/** The alley of the opening as light for the steel: square roots in 8 bits, times 24. */
async function loadAlley(): Promise<DataTexture> {
  const image = await new ImageBitmapLoader().setOptions({ colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).loadAsync(alley)
  const { width, height } = image
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, width, height).data
  // Half floats: phones cannot blend between the texels of a full float texture.
  const light = new Uint16Array(width * height * 4)
  const half = DataUtils.toHalfFloat
  const box = (x: number, from: number, to: number, soft: number) =>
    Math.min(1, Math.max(0, (x - from) / soft)) * Math.min(1, Math.max(0, (to - x) / soft))
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const at = (j * width + i) * 4
      const from = ((height - 1 - j) * width + i) * 4
      const elevation = (j / height - 0.5) * 180
      const azimuth = (i / width) * 360
      // Two soft boxes give the metal a clear highlight along its edges.
      const key = box(elevation, 28, 58, 6) * box(azimuth, 200, 330, 14) * 5.5
      const fill = box(elevation, -20, 50, 8) * box(azimuth, 24, 52, 6) * 3
      for (let k = 0; k < 3; k++) {
        light[at + k] = half(Math.min(24 * (pixels[from + k]! / 255) ** 2, 6) * 0.6 + key * [1, 0.95, 0.87][k]! + fill)
      }
      light[at + 3] = half(1)
    }
  }
  const texture = new DataTexture(light, width, height, RGBAFormat, HalfFloatType)
  texture.mapping = EquirectangularReflectionMapping
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

interface Piece {
  mesh: Mesh<BoxGeometry, ShaderMaterial>
  y: number
  speed: number
  h: number
  hSpeed: number
  wait: number
  scan: number
}

let introduced = false

export interface CoreScene {
  draw(view: View): void
  /** After the colours of the page have changed. */
  recolour(): void
  dispose(): void
}

/** Draws only when something moves. Calls onReady with the first full picture. */
export function createCoreScene(host: HTMLElement, onReady: () => void, onLost: () => void): CoreScene {
  // A context that was given back cannot be asked for again on the same canvas.
  const canvas = document.createElement('canvas')
  const renderer: WebGLRenderer = new Renderer({ canvas, antialias: true, alpha: true, stencil: false, powerPreference: 'low-power' })
  renderer.setPixelRatio(canvasDpr())
  renderer.toneMapping = NeutralToneMapping
  renderer.setClearColor(0, 0)
  host.append(canvas)

  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 1, 0, 1, 3000)
  camera.position.z = 1500
  const root = new Group()
  root.rotation.set(tilt, turn, 0)
  scene.add(root, new AmbientLight('#ffffff', 0.4))

  const cube = new BoxGeometry(1, 1, 1)
  const steel = new MeshStandardMaterial({ color: '#98a19d', metalness: 1, roughness: 0.36, envMapIntensity: 1.5 })
  const dark = new MeshStandardMaterial({ color: '#3a4541', metalness: 0.9, roughness: 0.5, envMapIntensity: 1.4 })
  const edge = new MeshStandardMaterial({ metalness: 0, roughness: 0.4, emissiveIntensity: 0.8 })
  const base = new Group()
  const cap = new Group()
  const posts = new Group()
  root.add(base, posts, cap)
  const warm = new Color(1.12, 1.02, 0.9)
  const cool = new Color()
  const pieces = new Map<string, Piece>()

  let view: View | null = null
  let builtFor = 0
  let capY = 0
  let capSpeed = 0
  let pointer = 0
  let frame = 0
  let last = 0
  let ready = false
  let closed = false

  const wake = () => {
    if (frame || closed) return
    last = performance.now()
    frame = requestAnimationFrame(render)
  }

  function buildFrame(side: number) {
    builtFor = side
    for (const group of [base, cap, posts]) group.clear()
    const add = (parent: Object3D, material: Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
      const mesh = new Mesh(cube, material)
      mesh.scale.set(w, h, d)
      mesh.position.set(x, y, z)
      parent.add(mesh)
    }
    const r = side / 2 + (side > 100 ? 7 : 4)
    const bar = side > 100 ? 4 : 2.5
    add(base, dark, side + bar * 5, bar * 2, side + bar * 5, 0, -bar - 1.5, 0)
    add(base, steel, side + bar * 4, 1.5, side + bar * 4, 0, -0.8, 0)
    for (const x of [-r, r]) add(posts, steel, bar, 1, bar, x, 0, -r)
    for (const at of [-r, r]) {
      add(cap, steel, r * 2 + bar, bar + 1, bar, 0, 0, at)
      add(cap, edge, r * 2 + bar, 1.4, bar + 0.6, 0, bar / 2 + 1, at)
      add(cap, steel, bar, bar + 1, r * 2 + bar, at, 0, 0)
      add(cap, edge, bar + 0.6, 1.4, r * 2 + bar, at, bar / 2 + 1, 0)
    }
  }

  function recolour() {
    const style = getComputedStyle(document.documentElement)
    const colour = (name: string) => new Color(style.getPropertyValue(name).trim())
    edge.color.copy(colour(view?.frame === 'over' ? '--hot' : view?.frame === 'unset' ? '--seam' : '--accent'))
    edge.emissive.copy(edge.color)
    // The light on the shaded face: the accent, as bright in every theme.
    const { r, g, b } = colour('--accent').getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace)
    const most = Math.max(r, g, b)
    const least = Math.min(r, g, b) / most
    // Pale enough that a deep accent does not dye the food.
    cool.setRGB(r / most, g / most, b / most).lerp(new Color(1, 1, 1), Math.max(0.3, (0.7 - least) / (1 - least))).multiplyScalar(0.84)
    dark.color.copy(cool).multiplyScalar(0.3)
    wake()
  }

  function addPiece(tile: Tile, key: string, side: number): Piece {
    // The same small irregularities for the same food every time.
    const chance = [...key].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7) / 9973
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTile: { value: null },
        uSize: { value: Math.max(side, 90) * 1.02 },
        uSeed: { value: chance },
        uWet: { value: wet.includes(tile) ? 1 : 0.35 },
        uDim: { value: 1 },
        uFit: { value: tile === 'qua' ? 1 : 0 },
        uScan: { value: 2 },
        uFocus: { value: 0 },
        uWarm: { value: warm },
        uCool: { value: cool },
      },
    })
    const mesh = new Mesh(cube, material)
    mesh.scale.set(side * (0.955 + chance * 0.06), 1, side * (0.955 + ((chance * 7) % 1) * 0.06))
    mesh.rotation.y = (chance - 0.5) * 0.05
    mesh.visible = false
    root.add(mesh)
    return { mesh, y: 0, speed: 0, h: 1, hSpeed: 0, wait: 0, scan: 2 }
  }

  function draw(next: View) {
    const { core, width, height, side } = next
    if (next.width !== view?.width || next.height !== view.height) {
      renderer.setSize(width, height)
      camera.right = width
      camera.top = height
      camera.updateProjectionMatrix()
    }
    const frameChanged = next.frame !== view?.frame
    const first = view === null
    view = next
    if (builtFor !== side) {
      buildFrame(side)
      for (const key of pieces.keys()) drop(key)
    }
    if (frameChanged) recolour()
    root.position.set(width / 2, next.foot, 0)

    const calm = isCalm()
    const intro = first && !introduced && !calm
    introduced = true
    if (first) capY = capHeight(next)
    const loading: Promise<unknown>[] = []
    let fresh = 0
    for (const slab of core.slabs) {
      if (pieces.has(slab.key)) continue
      const piece = addPiece(slab.tile, slab.key, side)
      const falls = !calm && (intro || !first) && slab.shown
      piece.y = falls ? Math.max(core.mark ?? 0, core.top) + 70 + fresh * 30 : slab.y
      piece.h = slab.h
      piece.wait = falls ? fresh * (intro ? 0.035 : 0.055) : 0
      piece.scan = falls && !intro ? 1.4 + fresh * 0.1 : 2
      fresh++
      pieces.set(slab.key, piece)
      loading.push(
        loadTile(slab.tile).then(
          (texture) => {
            piece.mesh.material.uniforms['uTile']!.value = texture
            piece.mesh.visible = true
            if (ready) wake()
          },
          () => {},
        ),
      )
    }
    if (first) {
      const light = loadAlley().then((texture) => {
        if (closed) return
        const generator = new PMREMGenerator(renderer)
        steel.envMap = dark.envMap = generator.fromEquirectangular(texture).texture
        steel.needsUpdate = dark.needsUpdate = true
        generator.dispose()
        texture.dispose()
      })
      void Promise.all([...loading, light.catch(() => {})]).then(() => {
        if (closed) return
        ready = true
        wake()
      })
    }
    if (ready) wake()
  }

  const capHeight = ({ core, frame }: View) => (frame === 'none' ? -14 : frame === 'unset' ? core.height - 26 : (core.mark ?? 0))

  function drop(key: string) {
    const piece = pieces.get(key)!
    root.remove(piece.mesh)
    piece.mesh.material.dispose()
    pieces.delete(key)
  }

  function render(now: number) {
    frame = 0
    if (!view || !ready || closed) return
    const step = Math.min((now - last) / 1000, 1 / 30)
    last = now
    const calm = isCalm()
    const { core, focus } = view
    let moving = false
    const towards = (value: number, target: number, share = 0.2) => {
      if (calm || Math.abs(target - value) < 0.004) return target
      moving = true
      return value + (target - value) * share
    }

    root.rotation.y = towards(root.rotation.y, turn + pointer * 0.16, 0.12)

    const wanted = new Map(core.slabs.map((slab) => [slab.key, slab]))
    const highest = Math.max(core.mark ?? 0, core.top)
    for (const [key, piece] of pieces) {
      const slab = wanted.get(key)
      const uniforms = piece.mesh.material.uniforms
      if (!slab) {
        // Taken off the stack: up and away.
        piece.speed += 900 * step
        piece.y += piece.speed * step
        uniforms['uDim']!.value *= 0.9
        moving = true
        if (calm || piece.y > highest + 260) {
          drop(key)
          continue
        }
      } else if (calm) {
        piece.y = slab.y
        piece.h = slab.h
        piece.speed = piece.hSpeed = piece.wait = 0
        piece.scan = 2
      } else if (piece.wait > 0) {
        piece.wait -= step
        moving = true
      } else {
        piece.speed += (210 * (slab.y - piece.y) - 23 * piece.speed) * step
        piece.y += piece.speed * step
        piece.hSpeed += (210 * (slab.h - piece.h) - 27 * piece.hSpeed) * step
        piece.h = Math.max(0, piece.h + piece.hSpeed * step)
        if (piece.scan < 2) {
          piece.scan -= step * 1.5
          if (piece.scan < -0.05) piece.scan = 2
        }
        if (Math.abs(piece.speed) + Math.abs(slab.y - piece.y) + Math.abs(slab.h - piece.h) > 0.05 || piece.scan < 2) moving = true
        else {
          piece.y = slab.y
          piece.h = slab.h
        }
      }
      const seen = Math.max(0.9, piece.h - (piece.h > 3 ? 0.7 : 0))
      piece.mesh.scale.y = seen / cosTilt
      piece.mesh.position.y = (piece.y + piece.h / 2) / cosTilt
      const lit = focus !== null && slab !== undefined && (focus === key || focus === slab.row)
      uniforms['uFocus']!.value = towards(uniforms['uFocus']!.value, lit ? 1 : 0)
      if (slab) uniforms['uDim']!.value = towards(uniforms['uDim']!.value, focus !== null && !lit ? 0.72 : 1)
      uniforms['uScan']!.value = piece.scan > 1.2 && piece.scan < 2 ? 1.2 : piece.scan
    }

    const capTarget = capHeight(view)
    if (calm) capY = capTarget
    else {
      capSpeed += (260 * (capTarget - capY) - 24 * capSpeed) * step
      capY += capSpeed * step
      if (Math.abs(capSpeed) + Math.abs(capTarget - capY) > 0.05) moving = true
    }
    const height = capY / cosTilt
    cap.position.y = height + 3
    cap.visible = posts.visible = capY > -6
    for (const post of posts.children) {
      post.scale.y = Math.max(1, height + 8)
      post.position.y = post.scale.y / 2 - 3
    }

    renderer.render(scene, camera)
    if (canvas.dataset['ready'] === undefined) {
      canvas.dataset['ready'] = ''
      onReady()
    }
    if (moving) frame = requestAnimationFrame(render)
  }

  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || isCalm() || isLight()) return
    pointer = event.clientX / innerWidth - 0.5
    if (ready && scrollY < innerHeight) wake()
  }
  const onContextLost = (event: Event) => {
    event.preventDefault()
    onLost()
  }
  addEventListener('pointermove', onPointer, { passive: true })
  canvas.addEventListener('webglcontextlost', onContextLost)

  return {
    draw,
    recolour,
    dispose() {
      closed = true
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', onPointer)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      for (const key of [...pieces.keys()]) drop(key)
      for (const tile of tiles.values()) void tile.then((texture) => texture.dispose(), () => {})
      cube.dispose()
      steel.envMap?.dispose()
      for (const material of [steel, dark, edge]) material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
