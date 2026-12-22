import { lazy, type ComponentType } from 'react'

let webgl: boolean | undefined
/** Whether 3D can be shown at all; asked once, before three.js is downloaded. */
export function hasWebGL(): boolean {
  if (webgl === undefined) {
    try {
      const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
      webgl = context !== null
      context?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      webgl = false
    }
  }
  return webgl
}

interface Hints extends Navigator {
  deviceMemory?: number
  connection?: { saveData?: boolean; effectiveType?: string }
}

/** Phones and small computers: smaller textures, fewer pixels, no heavy passes. */
export function isLight(): boolean {
  const { deviceMemory = 8, hardwareConcurrency = 8 } = navigator as Hints
  return matchMedia('(pointer: coarse)').matches || deviceMemory <= 4 || hardwareConcurrency <= 4
}

/** The person or the network asks for as little data as possible. */
export function savesData(): boolean {
  const { connection } = navigator as Hints
  return connection?.saveData === true || /2g/.test(connection?.effectiveType ?? '')
}

/** Device pixels per CSS pixel for a canvas. */
export const canvasDpr = () => Math.min(devicePixelRatio, isLight() ? 1.75 : 2)

/** lazy() that can also be started early, when the next screen is known. */
export function lazyWithPreload<Props extends object>(load: () => Promise<{ default: ComponentType<Props> }>) {
  return Object.assign(lazy(load), { preload: () => void load().catch(() => {}) })
}

// Small notes for this browser. One that refuses storage simply has none.

export function readMark(name: string): string | null {
  try {
    return localStorage.getItem(`macrorunner.${name}`)
  } catch {
    return null
  }
}
export function writeMark(name: string, value: string): void {
  try {
    localStorage.setItem(`macrorunner.${name}`, value)
  } catch {
    // Asked again next time.
  }
}
