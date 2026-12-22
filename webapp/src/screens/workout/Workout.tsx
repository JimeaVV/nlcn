import { useRef, type TouchEvent } from 'react'
import { navigate, usePage } from '../../app/nav'
import { useText } from '../../app/text'
import { History } from './History'
import { Plan } from './Plan'
import { RestBar } from './RestBar'
import { rest } from './rest'
import { words } from './text'
import styles from './Workout.module.css'

export default function Workout() {
  const t = useText(words)
  const page = usePage()
  const past = page === 'history'
  const resting = rest.use() !== null
  const touch = useRef<{ x: number; y: number } | null>(null)

  const onTouchEnd = (event: TouchEvent) => {
    const from = touch.current
    touch.current = null
    const to = event.changedTouches[0]
    if (!from || !to) return
    const x = to.clientX - from.x
    if (Math.abs(x) < 70 || Math.abs(x) < 2 * Math.abs(to.clientY - from.y)) return
    if (x < 0 !== past) navigate(x < 0 ? 'history' : 'workout')
  }
  return (
    <div
      className={`page ${styles.page} ${resting ? styles.resting : ''}`}
      onTouchStart={(event) => {
        const first = event.touches[0]
        const at = event.target as Element
        // Sheets sit elsewhere on the page but report their touches here too.
        const own = !event.currentTarget.contains(at) || at.closest('input, select, .choice')
        touch.current = first && event.touches.length === 1 && !own ? { x: first.clientX, y: first.clientY } : null
      }}
      onTouchEnd={onTouchEnd}
    >
      <h1 className="sr">{t.title}</h1>
      <nav className="tabs" aria-label={t.title}>
        <button type="button" aria-current={past ? undefined : 'page'} onClick={() => navigate('workout')}>
          {t.plan}
        </button>
        <button type="button" aria-current={past ? 'page' : undefined} onClick={() => navigate('history')}>
          {t.history}
        </button>
      </nav>
      <div hidden={past}>
        <Plan />
      </div>
      {past && <History />}
      <RestBar />
    </div>
  )
}
