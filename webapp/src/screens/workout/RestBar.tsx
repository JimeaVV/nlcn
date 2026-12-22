import type { CSSProperties } from 'react'
import { useText } from '../../app/text'
import { IconButton } from '../../ui/controls'
import { CloseIcon } from '../../ui/icons'
import { rest, shiftRest, stopRest, useNow } from './rest'
import { secondsLeft } from './restTime'
import { words } from './text'
import styles from './RestBar.module.css'

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Over the bottom bar for as long as a rest runs, and until it is put away. */
export function RestBar() {
  const t = useText(words)
  const value = rest.use()
  const now = useNow(value !== null && !value.rang)
  if (!value) return null
  const left = value.rang ? 0 : secondsLeft(value, now)
  const over = left === 0
  return (
    <aside className={`${styles.bar} ${over ? styles.over : ''}`} aria-label={t.rest}>
      <i className={styles.line} style={{ '--left': over ? 0 : left / value.seconds } as CSSProperties} aria-hidden="true" />
      <p>
        <strong role="timer" aria-label={over ? t.restOver : t.restLabel(clock(left))}>
          {over ? t.restOver : clock(left)}
        </strong>
        <span>{value.exercise}</span>
      </p>
      {!over && (
        <button type="button" aria-label={t.restLess} onClick={() => shiftRest(-15)}>
          −15
        </button>
      )}
      <button type="button" aria-label={t.restMore} onClick={() => shiftRest(15)}>
        +15
      </button>
      <IconButton label={t.restStop} onClick={stopRest}>
        <CloseIcon />
      </IconButton>
      <span className="sr" role="alert">
        {over ? t.restOver : ''}
      </span>
    </aside>
  )
}
