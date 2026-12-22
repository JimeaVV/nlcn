// A photo stays in memory: a small JPEG drawn anew, so without the place,
// time and camera that the original file carries.

export interface Photo {
  /** An object URL; revoke it when the photo is gone. */
  url: string
  /** What the relay gets. */
  base64: string
  width: number
  height: number
}

/** The longer side of what is sent (SPEC 4.2); at this size a JPEG is far below the relay's 3 MB. */
export const longestSide = 1024

export function fitWithin(width: number, height: number, longest = longestSide) {
  const scale = Math.min(1, longest / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** The part of a video that `object-fit: cover` shows in a box. */
export function visiblePart(width: number, height: number, boxWidth: number, boxHeight: number) {
  const scale = Math.max(boxWidth / width, boxHeight / height)
  const [w, h] = [boxWidth / scale, boxHeight / scale]
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h }
}

interface Part {
  x: number
  y: number
  width: number
  height: number
}

/** Draws at once; the encoding after it happens off the main thread. */
function draw(source: CanvasImageSource, part: Part): Promise<Photo> {
  const size = fitWithin(part.width, part.height)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d', { alpha: false })!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, size.width, size.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, part.x, part.y, part.width, part.height, 0, 0, size.width, size.height)
  return encode(canvas)
}

async function encode(canvas: HTMLCanvasElement): Promise<Photo> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
  if (!blob || blob.type !== 'image/jpeg') throw new Error('The photo could not be encoded')
  const { width, height } = canvas
  // Safari keeps the memory of a canvas until it is made small.
  canvas.width = canvas.height = 0
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  return { url: URL.createObjectURL(blob), base64: data.slice(data.indexOf(',') + 1), width, height }
}

/** What the viewfinder shows right now. */
export async function photoOfVideo(video: HTMLVideoElement): Promise<Photo> {
  const { width, height } = video.getBoundingClientRect()
  return draw(video, visiblePart(video.videoWidth, video.videoHeight, width, height))
}

/** A picture of any format the browser can open, turned upright. */
export async function photoOfFile(file: Blob): Promise<Photo> {
  const url = URL.createObjectURL(file)
  try {
    // An <img> follows the EXIF orientation in every browser, also when drawn.
    const image = new Image()
    image.src = url
    await image.decode()
    return await draw(image, { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight })
  } finally {
    URL.revokeObjectURL(url)
  }
}
