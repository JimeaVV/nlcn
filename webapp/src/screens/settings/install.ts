import { useSyncExternalStore } from 'react'

// Chrome offers the install prompt once, soon after the page loads, so this
// file has to be loaded by then (main.tsx).

interface InstallEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let offer: InstallEvent | null = null
let done = false
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((listener) => listener())

addEventListener('beforeinstallprompt', (event) => {
  // Not Chrome's own banner over the page: there is a button in Settings.
  event.preventDefault()
  offer = event as InstallEvent
  changed()
})
addEventListener('appinstalled', () => {
  offer = null
  done = true
  changed()
})

const standalone = matchMedia('(display-mode: standalone)')

export type InstallState = 'installed' | 'offer' | 'iphone' | 'android' | 'computer'

function state(): InstallState {
  if (done || standalone.matches || (navigator as { standalone?: boolean }).standalone === true) return 'installed'
  if (offer) return 'offer'
  // An iPad says it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return 'iphone'
  return /Android/.test(navigator.userAgent) ? 'android' : 'computer'
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  standalone.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    standalone.removeEventListener('change', listener)
  }
}
export const useInstall = () => useSyncExternalStore(subscribe, state)

export async function install() {
  const event = offer
  if (!event) return
  await event.prompt()
  await event.userChoice
  // The event works once; Chrome sends another if it is worth asking again.
  offer = null
  changed()
}
