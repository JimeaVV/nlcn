import { useEffect, useRef, useSyncExternalStore } from 'react'

const query = matchMedia('(min-width: 1100px)')
const subscribe = (listener: () => void) => {
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
export const useWide = () => useSyncExternalStore(subscribe, () => query.matches)

/**
 * Lifts a bar over an iPhone's keyboard, which covers the page instead of
 * shrinking it. Android shrinks the page, so there is nothing to do.
 */
export function useAboveKeyboard() {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const view = visualViewport
    if (!view) return
    const update = () => {
      const covered = innerHeight - view.height - view.offsetTop
      if (bar.current) bar.current.style.bottom = view.scale < 1.05 && covered > 80 ? `${covered}px` : ''
    }
    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
    }
  }, [])
  return bar
}
