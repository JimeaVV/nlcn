import { type CSSProperties, useEffect, useState } from 'react'
import { navigate } from '../../app/nav'
import { useText } from '../../app/text'
import { Button } from '../../ui/controls'
import type { Photo } from './photo'
import { timeoutMs } from './relay'
import { BackGuard } from './BackGuard'
import styles from './scan.module.css'
import { type Trouble, words } from './text'

/** The time, again every second. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

const two = (value: number) => String(value).padStart(2, '0')
/** "14:00", "14:00 ngày mai", or "42 giây" when it is soon. */
export function whenText(until: number, now: number, t: (typeof words)['vi']): string {
  const left = until - now
  if (left < 90_000) return t.seconds(Math.max(1, Math.ceil(left / 1000)))
  const date = new Date(until)
  const time = `${two(date.getHours())}:${two(date.getMinutes())}`
  return date.getDate() === new Date(now).getDate() ? time : t.tomorrow(time)
}

export interface Problem {
  kind: Trouble
  until: number | null
}

interface Props {
  photo: Photo
  /** What is going on: nothing yet, the photo is sent, or the names are looked up. */
  step: 'still' | 'asking' | 'looking'
  /** When the photo was sent. */
  since: number
  problem: Problem | null
  onBack: () => void
  onAgain: () => void
  onCode: () => void
  onRetake: () => void
  onByHand: () => void
}

/** The photo held still while Claude looks at it, or with what went wrong. */
export function LookStage(props: Props) {
  const { photo, step, problem } = props
  const t = useText(words)
  return (
    <main className={styles.stage}>
      <BackGuard onBack={props.onBack} />
      <div className={styles.view}>
        <div className={styles.fit}>
          <div
            className={`${styles.photo} ${problem ? styles.filling : step === 'still' ? '' : styles.cutting}`}
            style={{ '--ratio': photo.width / photo.height } as CSSProperties}
          >
            <img src={photo.url} alt={t.photo} width={photo.width} height={photo.height} />
            {!problem && step !== 'still' && (
              <div className={styles.blade} aria-hidden="true">
                <img src={photo.url} alt="" />
              </div>
            )}
          </div>
        </div>
      </div>
      <div className={styles.tray}>{problem ? <Failed {...props} problem={problem} /> : step !== 'still' && <Waiting {...props} />}</div>
    </main>
  )
}

function Waiting({ step, since, onByHand }: Props) {
  const t = useText(words)
  const seconds = Math.max(0, Math.floor((useNow() - since) / 1000))
  return (
    <>
      <div className={styles.told}>
        <h1 role="status">{step === 'asking' ? t.asking : t.looking}</h1>
        {step === 'asking' && <p className="num">{t.askingBody(seconds, timeoutMs / 1000)}</p>}
      </div>
      <Button wide onClick={onByHand}>
        {t.dontWait}
      </Button>
    </>
  )
}

const again: ReadonlySet<Trouble> = new Set(['busy', 'timeout', 'offline', 'failed', 'stopped', 'minute', 'data'])

function Failed({ problem, onAgain, onCode, onRetake, onByHand }: Props & { problem: Problem }) {
  const t = useText(words)
  const now = useNow()
  const { kind, until } = problem
  const { title, body } = t.troubles[kind]
  const resting = until !== null && until > now
  const byHandFirst = kind === 'daily'
  const retakeFirst = kind === 'refused' || kind === 'empty'
  return (
    <>
      <div className={styles.told} role="alert">
        <h1>{title}</h1>
        <p className="num">
          {body}
          {resting && ` ${kind === 'daily' ? t.backAt(whenText(until, now, t)) : t.waitFor(whenText(until, now, t))}`}
        </p>
      </div>
      {again.has(kind) && (
        <Button look="hot" wide disabled={resting} onClick={onAgain}>
          {kind === 'data' ? t.retry : t.again}
        </Button>
      )}
      {(kind === 'invite' || kind === 'unsent') && (
        <Button look="hot" wide onClick={onCode}>
          {kind === 'invite' ? t.otherCode : t.turnOnSend}
        </Button>
      )}
      <div className={styles.pair}>
        <Button look={retakeFirst ? 'hot' : 'quiet'} onClick={onRetake}>
          {t.retake}
        </Button>
        <Button look={byHandFirst ? 'main' : 'quiet'} onClick={onByHand}>
          {t.notNow}
        </Button>
      </div>
      {kind === 'invite' && (
        <Button look="text" wide onClick={() => navigate('settings')}>
          {t.settings}
        </Button>
      )}
    </>
  )
}
