import { type Camera, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, type Object3D, RedFormat, Texture, type WebGLRenderer } from 'three'
import { file } from '../assets'

/** Decoded off the main thread, with the numbers as they are in the file. */
export async function bitmap(url: string, options: ImageBitmapOptions = {}) {
  const raw: ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...options }
  const blob = await file(url)
  try {
    return await createImageBitmap(blob, raw)
  } catch {
    // Some browsers show a format in <img> before they take it here.
    const image = new Image()
    const address = URL.createObjectURL(blob)
    try {
      image.src = address
      await image.decode()
      return await createImageBitmap(image, raw)
    } finally {
      URL.revokeObjectURL(address)
    }
  }
}

export async function texture(url: string, { mips = false, anisotropy = 1, up = false, grey = false } = {}) {
  const map = new Texture(await bitmap(url, up ? { imageOrientation: 'flipY' } : {}))
  map.flipY = false
  map.colorSpace = NoColorSpace
  map.generateMipmaps = mips
  map.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = anisotropy
  if (grey) map.format = RedFormat
  map.needsUpdate = true
  // The decoded picture is of no use once the GPU has it.
  map.onUpdate = () => {
    if (map.image instanceof ImageBitmap) map.image.close()
    map.onUpdate = null
  }
  return map
}

/**
 * Like WebGLRenderer.compileAsync, which throws where nobody can catch it when
 * the materials are disposed meanwhile: somebody enters the app at once.
 */
export async function compile(gl: WebGLRenderer, object: Object3D, camera: Camera) {
  const materials = [...gl.compile(object, camera)]
  const waiting = () =>
    materials.some((material) => {
      const { currentProgram } = gl.properties.get(material) as { currentProgram?: { isReady(): boolean } }
      return currentProgram !== undefined && !currentProgram.isReady()
    })
  do await new Promise((resolve) => setTimeout(resolve, 10))
  while (waiting())
}
