import { type RefObject, useEffect, useState } from 'react'

/**
 * Keeps the sheet around [inside] above the keyboard and says when little
 * height is left. Android shrinks the page itself (interactive-widget in
 * index.html); iPhones only shrink the visual viewport.
 */
export function useKeyboardRoom(inside: RefObject<HTMLElement | null>): boolean {
  const [tight, setTight] = useState(false)
  useEffect(() => {
    const view = visualViewport
    const sheet = inside.current?.closest<HTMLElement>('.sheet')
    if (!view || !sheet) return
    const update = () => {
      if (view.scale > 1.05) return
      const covered = innerHeight - view.height - view.offsetTop
      const lifted = covered > 80 && innerWidth < 700
      sheet.style.bottom = lifted ? `${covered}px` : ''
      sheet.style.maxHeight = lifted ? `${view.height - 8}px` : ''
      setTight(view.height < 480)
    }
    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
    }
  }, [inside])
  return tight
}
