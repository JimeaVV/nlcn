import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'

// Pages are paths; an open sheet or dialog is one more history entry on the
// same path, so a phone's back button closes it instead of leaving the page.

export const paths = {
  opening: '/gioi-thieu',
  today: '/hom-nay',
  diary: '/an-uong',
  mealPlan: '/an-uong/thuc-don',
  saved: '/an-uong/da-luu',
  workout: '/tap-luyen',
  history: '/tap-luyen/lich-su',
  profile: '/ho-so',
  settings: '/cai-dat',
  scan: '/quet',
} as const
export type Page = keyof typeof paths

const pages = new Map<string, Page>(Object.entries(paths).map(([page, path]) => [path, page as Page]))
/** The four sections of the bottom bar: moving between them does not pile up history. */
const sections: readonly Page[] = ['diary', 'mealPlan', 'saved', 'workout', 'history', 'profile']

interface Overlay {
  close(): void
}

const listeners = new Set<() => void>()
const overlays: Overlay[] = []
let traversing = false
/** On the way out of a page, together with its overlays. */
let leaving = false
let scheduled = false
/** Pages this visit put on top of the first one. */
let pushed = 0

interface State {
  /** Overlays open above the page. */
  depth?: number
  pages?: number
}
const state = () => (history.state ?? {}) as State
const depth = () => state().depth ?? 0
const readPage = (): Page => pages.get(location.pathname.replace(/(.)\/$/, '$1')) ?? 'today'
let page: Page = 'today'

function show() {
  page = readPage()
  for (const listener of listeners) listener()
}

/** Brings the number of history entries in line with the open overlays. */
function sync() {
  scheduled = false
  if (traversing || leaving) return
  const extra = depth() - overlays.length
  if (extra > 0) {
    traversing = true
    history.go(-extra)
  } else {
    for (let i = extra; i < 0; i++) history.pushState({ ...state(), depth: depth() + 1 }, '')
  }
}

// Later, so that a sheet closing while another opens keeps one entry.
function syncSoon() {
  if (scheduled) return
  scheduled = true
  setTimeout(sync)
}

function onPopState() {
  if (!traversing) while (overlays.length > depth()) overlays.pop()!.close()
  traversing = leaving = false
  pushed = state().pages ?? 0
  show()
  syncSoon()
}

/** Reads the address once, before the first render. `first` is the page for "/". */
export function startNavigation(first: Page) {
  if (!pages.has(location.pathname.replace(/(.)\/$/, '$1'))) history.replaceState(null, '', paths[first] + location.search)
  else history.replaceState({ pages: 0 }, '')
  page = readPage()
  addEventListener('popstate', onPopState)
}

export function navigate(to: Page, options: { replace?: boolean } = {}) {
  const inOverlay = depth() > 0
  while (overlays.length > 0) overlays.pop()!.close()
  if (to === page && !inOverlay) return
  const replace = options.replace || inOverlay || (sections.includes(page) && (sections.includes(to) || to === 'today'))
  if (replace) history.replaceState({ pages: pushed }, '', paths[to])
  else history.pushState({ pages: ++pushed }, '', paths[to])
  show()
}

/** Leaves a page opened over another one (Settings, Scan), and what is open on it. */
export function leave(fallback: Page = 'today') {
  if (traversing) {
    // An overlay's entry is still being removed.
    addEventListener('popstate', () => setTimeout(leave, 0, fallback), { once: true })
  } else if (pushed > 0) {
    leaving = true
    history.go(-depth() - 1)
  } else navigate(fallback, { replace: true })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const usePage = () => useSyncExternalStore(subscribe, () => page)
export const currentPage = () => page

/** While mounted, Back and Escape call onClose instead of leaving the page. */
export function useOverlay(onClose: () => void) {
  const close = useEffectEvent(onClose)
  useEffect(() => {
    const overlay: Overlay = { close: () => close() }
    overlays.push(overlay)
    syncSoon()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && overlays.at(-1) === overlay) {
        event.stopPropagation()
        close()
      }
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      const index = overlays.indexOf(overlay)
      if (index >= 0) overlays.splice(index, 1)
      syncSoon()
    }
  }, [])
}
