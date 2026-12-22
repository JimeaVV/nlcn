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
      // Not just a phone on its side: a keyboard takes a third of the screen or more.
      const { width, height } = screen
      const whole = innerWidth > view.height ? Math.min(width, height) : Math.max(width, height)
      setTight(view.height < Math.min(480, whole * 0.68))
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
