// Weight plates and the bar, turned from profiles. Drawn into their own
// antialiased picture (layers.ts), so the materials do the screen's colour
// conversion themselves.
import * as THREE from 'three'
import { envFile } from '../assets'
import { bitmap } from './textures'

type Profile = readonly (readonly [number, number])[]

/** Round about the axis, sharp from one step of the profile to the next. */
function turn(profile: Profile, around: number) {
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1]!
    const [r1, y1] = profile[i]!
    const length = Math.hypot(r1 - r0, y1 - y0) || 1
    const [nr, ny] = [(y1 - y0) / length, (r0 - r1) / length]
    const first = position.length / 3
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2
      const [s, c] = [Math.sin(a), Math.cos(a)]
      position.push(r0 * s, y0, r0 * c, r1 * s, y1, r1 * c)
      normal.push(nr * s, ny, nr * c, nr * s, ny, nr * c)
      uv.push(j / around, (i - 1) / (profile.length - 1), j / around, i / (profile.length - 1))
      if (j < around) {
        const at = first + j * 2
        index.push(at, at + 2, at + 1, at + 1, at + 2, at + 3)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}

/** Khronos neutral tone mapping and sRGB, written into the picture. */
function forScreen<M extends THREE.MeshPhysicalMaterial>(material: M): M {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        /* glsl */ `vec3 toScreen(vec3 c){ c*=1.05; float x=min(c.r,min(c.g,c.b)); c-=x<.08?x-6.25*x*x:.04; float p=max(c.r,max(c.g,c.b));
          if(p>=.76){ float d=.24; float q=1.-d*d/(p+d-.76); c*=q/p; c=mix(c,vec3(q),1.-1./(.15*(p-q)+1.)); }
          return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); }
        void main() {`,
      )
      .replace('#include <tonemapping_fragment>', '')
      .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb=toScreen(gl_FragColor.rgb);')
  }
  return material
}

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return [canvas, canvas.getContext('2d')!] as const
}

/** Fine rings left by the lathe. */
function grooves(seed: number) {
  const [canvas, context] = canvasOf(4, 512)
  let value = seed
  for (let i = 0; i < 512; i++) {
    value = (value * 16807) % 2147483647
    const grey = 118 + (value / 2147483647 - 0.5) * 90 + 20 * Math.sin(i * 0.21)
    context.fillStyle = `rgb(${grey},${grey},${grey})`
    context.fillRect(0, i, 4, 1)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

export interface Disc {
  group: THREE.Group
  height: number
  radius: number
}

/** Height by grams; the grams stand on the rim. */
export function disc(label: string, grams: number, color: string, radius: number, envMap: THREE.Texture, around: number): Disc {
  const group = new THREE.Group()
  const height = Math.max(0.07, grams * 0.0052)
  const bevel = Math.min(0.035, height * 0.28)
  const y = height / 2
  const hub = 0.27
  const bumpMap = grooves(label.length * 91 + 7)
  const half: Profile = [
    [hub, y - 0.012],
    [hub + 0.03, y - 0.012],
    [hub + 0.05, y - 0.03],
    [radius * 0.6, y - 0.03],
    [radius * 0.66, y],
    [radius - bevel, y],
    [radius - bevel * 0.3, y - bevel * 0.3],
    [radius, y - bevel],
  ]
  const lower = half.map(([r, h]) => [r, -h] as const)
  const body = turn([...lower, ...[...half].reverse()], around)
  const enamel = { color, roughness: 0.4, metalness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.22, envMap, envMapIntensity: 1.5, bumpMap, bumpScale: 0.25 }
  group.add(new THREE.Mesh(body, forScreen(new THREE.MeshPhysicalMaterial(enamel))))

  const h = y + 0.012
  const steel = { color: '#c9d2ce', roughness: 0.3, metalness: 1, envMap, envMapIntensity: 1.5, anisotropy: 0.75, bumpMap, bumpScale: 0.12 }
  const core = turn([[0.105, -h], [hub - 0.02, -h], [hub, -h + 0.02], [hub, h - 0.02], [hub - 0.02, h], [0.125, h], [0.105, h - 0.02], [0.105, -h]], around)
  group.add(new THREE.Mesh(core, forScreen(new THREE.MeshPhysicalMaterial(steel))))

  if (height > 0.12) {
    // As wide as the rim is long, so the letters are not stretched.
    const band = (height - 2 * bevel) * 0.94
    const width = 4096
    const [canvas, context] = canvasOf(width, Math.round((width * band) / (2 * Math.PI * radius)))
    context.fillStyle = 'rgb(10 20 17 / 0.88)'
    context.textBaseline = 'middle'
    context.font = `condensed 700 ${Math.round(canvas.height * 0.8)}px Saira, sans-serif`
    const times = Math.max(2, Math.floor(width / (context.measureText(label).width * 1.9)))
    for (let i = 0; i < times; i++) context.fillText(label, (width / times) * i + 40, canvas.height * 0.55)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const rim = new THREE.CylinderGeometry(radius + 0.0015, radius + 0.0015, band, around, 1, true)
    group.add(new THREE.Mesh(rim, forScreen(new THREE.MeshPhysicalMaterial({ map, transparent: true, roughness: 0.6, envMap, envMapIntensity: 0.6 }))))
  }
  return { group, height, radius }
}

export function bar(envMap: THREE.Texture, around: number) {
  const group = new THREE.Group()
  const add = (geometry: THREE.BufferGeometry, look: THREE.MeshPhysicalMaterialParameters) =>
    group.add(new THREE.Mesh(geometry, forScreen(new THREE.MeshPhysicalMaterial({ metalness: 1, envMap, envMapIntensity: 1.4, ...look }))))
  add(turn([[0, 0], [0.1, 0], [0.1, 1.57], [0.098, 1.6], [0.075, 1.62], [0, 1.62]], around), { color: '#d5dcd8', roughness: 0.27 })
  add(turn([[0, -0.15], [0.15, -0.15], [0.165, -0.135], [0.165, -0.015], [0.15, 0], [0, 0]], around), { color: '#59645f', roughness: 0.42 })

  const [canvas, context] = canvasOf(64, 64)
  context.fillStyle = '#888'
  context.fillRect(0, 0, 64, 64)
  context.strokeStyle = '#222'
  context.lineWidth = 9
  for (let i = -64; i < 128; i += 32) {
    context.beginPath()
    context.moveTo(i, 0)
    context.lineTo(i + 64, 64)
    context.moveTo(i + 64, 0)
    context.lineTo(i, 64)
    context.stroke()
  }
  const knurl = new THREE.CanvasTexture(canvas)
  knurl.wrapS = knurl.wrapT = THREE.RepeatWrapping
  knurl.repeat.set(9, 70)
  add(new THREE.CylinderGeometry(0.062, 0.062, 9, 48, 1, true).translate(0, -4.6, 0), { color: '#b9c3be', roughness: 0.34, bumpMap: knurl, bumpScale: 1.2 })
  return group
}

/** The alley's light for the metal, with two soft boxes for a clear edge. */
export async function loadLight(gl: THREE.WebGLRenderer) {
  const image = await bitmap(envFile)
  const { width, height } = image
  const [, context] = canvasOf(width, height)
  context.drawImage(image, 0, 0)
  image.close()
  const pixels = context.getImageData(0, 0, width, height).data
  // Half floats: phones cannot blend between the texels of a full float texture.
  const light = new Uint16Array(width * height * 4)
  const half = THREE.DataUtils.toHalfFloat
  const box = (x: number, from: number, to: number, soft: number) =>
    Math.min(1, Math.max(0, (x - from) / soft)) * Math.min(1, Math.max(0, (to - x) / soft))
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const at = (j * width + i) * 4
      const from = ((height - 1 - j) * width + i) * 4
      const up = (j / height - 0.5) * 180
      const turned = (i / width) * 360
      const key = box(up, 28, 58, 6) * box(turned, 200, 330, 14) * 5.5 + box(up, -14, 6, 5) * box(turned, 240, 300, 10) * 0.9
      const jade = box(up, -20, 50, 8) * box(turned, 24, 52, 6) * 4
      for (let k = 0; k < 3; k++)
        light[at + k] = half(Math.min(24 * (pixels[from + k]! / 255) ** 2, 6) * 0.75 + key * [1, 0.95, 0.87][k]! + jade * [0.36, 1, 0.72][k]!)
      light[at + 3] = half(1)
    }
  }
  const map = new THREE.DataTexture(light, width, height, THREE.RGBAFormat, THREE.HalfFloatType)
  map.mapping = THREE.EquirectangularReflectionMapping
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  const generator = new THREE.PMREMGenerator(gl)
  const target = generator.fromEquirectangular(map)
  generator.dispose()
  map.dispose()
  return target
}
