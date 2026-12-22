// Addresses of the scene's files and their download, apart from three.js so
// that both start at the same moment.
import alley from './assets/alley.glb?url'
import signs from './assets/signs.webp'
import colour from './assets/alb-s.avif'
import relief from './assets/nr-s.avif'
import mask from './assets/msk-s.avif'
import lightA from './assets/lmA.avif'
import lightB from './assets/lmB.avif'
import lightASmall from './assets/lmA-s.avif'
import lightBSmall from './assets/lmB-s.avif'
import env from './assets/env.webp'

export const alleyFiles = (light: boolean) => ({
  alley,
  signs,
  colour,
  relief,
  mask,
  lightA: light ? lightASmall : lightA,
  lightB: light ? lightBSmall : lightB,
})
export const envFile = env

const pictures = import.meta.glob<string>('./assets/{set,table,asm,bowl,broth,noodles,beef,herbs}{,-s}.webp', { eager: true, import: 'default', query: '?url' })
const reliefs = import.meta.glob<string>('./assets/*_d.webp', { eager: true, import: 'default', query: '?url' })
export type Picture = 'set' | 'table' | 'asm' | 'bowl' | 'broth' | 'noodles' | 'beef' | 'herbs'
export const pictureFile = (name: Picture, light: boolean) => pictures[`./assets/${name}${light ? '-s' : ''}.webp`]!
export const reliefFile = (name: Exclude<Picture, 'set' | 'table'>) => reliefs[`./assets/${name}_d.webp`]!

const kept = new Map<string, Promise<Blob>>()
let stopping = new AbortController()
/** Kept packed (about 3 MB) while the page is open, for scrolling back into the alley. */
export function file(url: string): Promise<Blob> {
  let blob = kept.get(url)
  if (!blob) {
    blob = fetch(url, { signal: stopping.signal }).then((response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`)
      return response.blob()
    })
    blob.catch(() => kept.delete(url))
    kept.set(url, blob)
  }
  return blob
}
/** Also stops what is still on its way. */
export function forgetFiles() {
  stopping.abort()
  stopping = new AbortController()
  kept.clear()
}

/** Everything the first live picture needs. */
export function startDownload(light: boolean) {
  for (const url of [...Object.values(alleyFiles(light)), pictureFile('asm', light), reliefFile('asm')]) file(url).catch(() => {})
}
