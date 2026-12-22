import { useEffect, useRef, useState } from 'react'
import { isCalm } from '../../app/preferences'
import { inputNumber } from '../../app/format'
import { database, keepStorage } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { saveWorkoutLog } from '../../data/diary'
import type { WorkoutLogRow } from '../../data/schema'
import { type Difficulty, difficulties, type OverloadSuggestion, type RoutineExercise, suggestProgressiveOverload } from '../../engine/fitness'
import { Button, Choice, IconButton } from '../../ui/controls'
import { CheckIcon, MinusIcon, PlusIcon, TimerIcon } from '../../ui/icons'
import { notify } from '../../ui/overlays'
import { Barbell } from './Barbell'
import { nameIn, names } from './names'
import { barKind, bars } from './plates'
import { startRest, stopRest } from './rest'
import { type Draft, lastLog, previousOf, readLoad, readReps, type Session, session, draftOf, startDraft, stepLoad, stepReps } from './session'
import { words } from './text'
import styles from './Exercise.module.css'

const setNumbers = [0, 1, 2] as const

/** Three sets of one exercise. One large button moves on; a sweaty thumb needs nothing else. */
export function Exercise({
  exercise,
  session: current,
  last,
  onLogged,
}: {
  exercise: RoutineExercise
  session: Session
  last: WorkoutLogRow | undefined
  onLogged: (suggestion: OverloadSuggestion) => void
}) {
  const t = useText(words)
  const name = useText(names)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fresh] = useState(Date.now)
  const kind = barKind(exercise.equipment)
  const bar = bars.use()
  const draft = draftOf(current, exercise.name, Date.now()) ?? startDraft(last, exercise.equipment, fresh)
  const load = readLoad(draft.load)
  const reps = draft.reps.map(readReps)
  const badLoad = checked && load === null
  const badReps = checked && reps.some((count) => count === null)

  // The big button would lie over what comes next: the other sets, then how it felt.
  const sets = useRef<HTMLOListElement>(null)
  const effort = useRef<HTMLDivElement>(null)
  const shown = useRef(draft.done)
  useEffect(() => {
    if (shown.current === draft.done) return
    shown.current = draft.done
    const frame = requestAnimationFrame(() => {
      const next = effort.current ?? sets.current
      next?.scrollIntoView({ block: 'nearest', behavior: isCalm() ? 'instant' : 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [draft.done])

  const change = (part: Partial<Draft>) => {
    const latest = session.get() ?? current
    session.set({ ...latest, drafts: { ...latest.drafts, [exercise.name]: { ...draft, ...part, at: Date.now() } } })
  }
  const changeReps = (index: number, text: string) => change({ reps: draft.reps.map((old, i) => (i === index ? text : old)) as Draft['reps'] })
  const sound = () => {
    setChecked(true)
    return load !== null && reps.every((count) => count !== null)
  }

  const finishSet = () => {
    if (!sound()) return
    change({ done: draft.done + 1 })
    // After the last set comes the next exercise, not a rest.
    if (draft.done < 2) startRest(exercise.name)
    else stopRest()
  }
  const log = async () => {
    if (!sound()) return
    setBusy(true)
    try {
      const suggestion = suggestProgressiveOverload({
        exerciseName: exercise.name,
        currentWeight: load!,
        reps: [reps[0]!, reps[1]!, reps[2]!],
        difficulty: draft.difficulty,
        twoSessionRule: true,
        previousSession: previousOf(lastLog(database().rows.workout_logs, exercise.name)),
      })
      await saveWorkoutLog(database(), exercise.name, suggestion)
      keepStorage()
      const latest = session.get()
      if (latest) {
        const { [exercise.name]: _, ...drafts } = latest.drafts
        session.set({ ...latest, drafts })
      }
      setBusy(false)
      onLogged(suggestion)
    } catch (error) {
      console.error(error)
      notify(textNow(words).logFailed, { bad: true })
      setBusy(false)
    }
  }

  return (
    <div className={styles.exercise}>
      {kind && <Barbell load={load} kind={kind} choose />}
      <div className={styles.load}>
        <IconButton box label={t.lessLoad} onClick={() => change({ load: stepLoad(draft.load, -2.5, null) })}>
          <MinusIcon />
        </IconButton>
        <label className={badLoad ? styles.bad : undefined}>
          <span className="sr">{t.load} (kg)</span>
          <input
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="–"
            aria-invalid={badLoad || undefined}
            size={Math.max(2, draft.load.length)}
            value={draft.load}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            onBlur={() => load !== null && change({ load: inputNumber(load) })}
            onChange={(event) => change({ load: event.target.value })}
          />
          <span aria-hidden="true">kg</span>
        </label>
        <IconButton box label={t.moreLoad} onClick={() => change({ load: stepLoad(draft.load, 2.5, kind && bar[kind]) })}>
          <PlusIcon />
        </IconButton>
      </div>
      {badLoad && (
        <p className="field-error" role="alert">
          {t.loadError}
        </p>
      )}
      <div className={styles.doing}>
        <ol ref={sets} className={styles.sets}>
          {setNumbers.map((index) => {
            const done = index < draft.done
            const n = index + 1
            return (
              <li key={index} className={done ? styles.done : index === draft.done ? styles.current : ''}>
                <button
                  type="button"
                  className={styles.tick}
                  disabled={!done}
                  aria-label={done ? t.undoSet(n) : t.set(n)}
                  onClick={() => change({ done: index })}
                >
                  {t.set(n)}
                  {done && <CheckIcon />}
                </button>
                <IconButton label={t.lessReps(n)} onClick={() => changeReps(index, stepReps(draft.reps[index]!, -1))}>
                  <MinusIcon />
                </IconButton>
                <label className={checked && reps[index] === null ? styles.bad : undefined}>
                  <span className="sr">
                    {t.set(n)}, {t.reps}
                  </span>
                  <input
                    inputMode="numeric"
                    enterKeyHint="done"
                    autoComplete="off"
                    maxLength={3}
                    value={draft.reps[index]}
                    onFocus={(event) => event.target.select()}
                    onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                    onChange={(event) => changeReps(index, event.target.value)}
                  />
                  <span aria-hidden="true">{t.reps}</span>
                </label>
                <IconButton label={t.moreReps(n)} onClick={() => changeReps(index, stepReps(draft.reps[index]!, 1))}>
                  <PlusIcon />
                </IconButton>
              </li>
            )
          })}
        </ol>
        {badReps && (
          <p className="field-error" role="alert">
            {t.repsError}
          </p>
        )}
        {draft.done >= 3 && (
          <div ref={effort} className={styles.effort}>
            <Choice<Difficulty>
              label={t.effort}
              showLabel
              value={draft.difficulty}
              options={difficulties.map((value) => ({ value, label: nameIn(name, value) }))}
              onChange={(difficulty) => change({ difficulty })}
            />
          </div>
        )}
        <div className={styles.go}>
          {draft.done < 3 ? (
            <Button look="main" wide onClick={finishSet}>
              {t.setDone(draft.done + 1, reps[draft.done] ?? null)}
            </Button>
          ) : (
            <Button look="main" wide busy={busy} onClick={log}>
              {t.log}
            </Button>
          )}
        </div>
      </div>
      <div className={styles.rest}>
        <Button onClick={() => startRest(exercise.name)}>
          <TimerIcon />
          {t.startRest}
        </Button>
        {draft.done < 3 && (
          <Button look="text" onClick={() => sound() && change({ done: 3 })}>
            {t.logAll}
          </Button>
        )}
      </div>
    </div>
  )
}
