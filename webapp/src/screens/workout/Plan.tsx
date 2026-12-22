import { type CSSProperties, useMemo, useRef, useState } from 'react'
import { loadRecommendations, useLoaded } from '../../app/foodData'
import { formatShortDay, kg } from '../../app/format'
import { navigate } from '../../app/nav'
import { useExerciseName } from '../../app/exerciseNames'
import { isCalm } from '../../app/preferences'
import { database, keepStorage, useRows, useToday } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { saveWorkoutPlan } from '../../data/diary'
import {
  type OverloadSuggestion,
  recommendWorkoutRoutine,
  workoutExerciseLimits,
  type WorkoutLevel,
  workoutLevels,
  type WorkoutSplit,
  workoutSplits,
} from '../../engine/fitness'
import { Button, Choice, IconButton, Loading, Note, NumberField } from '../../ui/controls'
import { CheckIcon, MinusIcon, PlusIcon } from '../../ui/icons'
import { Dialog, notify } from '../../ui/overlays'
import { Barbell } from './Barbell'
import { Exercise } from './Exercise'
import { nameIn, names } from './names'
import { barKind } from './plates'
import { lastLog, repsOf, type Session, session } from './session'
import { advices, words } from './text'
import styles from './Plan.module.css'

export function Plan() {
  const current = session.use()
  const [editing, setEditing] = useState(false)
  if (!current || editing) return <Setup current={current} onClose={() => setEditing(false)} />
  return <Running session={current} onChange={() => setEditing(true)} />
}

const readMinutes = (text: string) => {
  const minutes = /^\d{1,3}$/.test(text.trim()) ? Number(text) : 0
  return minutes >= 15 && minutes <= 180 ? minutes : null
}

function Setup({ current, onClose }: { current: Session | null; onClose: () => void }) {
  const t = useText(words)
  const name = useText(names)
  const data = useLoaded(loadRecommendations)
  const [split, setSplit] = useState<WorkoutSplit>(current?.split ?? 'Push')
  const [level, setLevel] = useState<WorkoutLevel>(current?.level ?? 'Beginner')
  const [time, setTime] = useState(String(current?.routine.target_time ?? 45))
  const [error, setError] = useState<'time' | 'none' | null>(null)

  const create = () => {
    if (data.state !== 'ready') return
    const minutes = readMinutes(time)
    if (minutes === null) return setError('time')
    try {
      const routine = recommendWorkoutRoutine(data.value.exercises, split, level, minutes)
      session.set({ split, level, routine, savedId: null, drafts: session.get()?.drafts ?? {} })
      setError(null)
      onClose()
      scrollTo({ top: 0, behavior: 'instant' })
    } catch (problem) {
      console.error(problem)
      setError('none')
    }
  }
  const step = (by: number) => {
    const minutes = Number(time) || 45
    // To the next quarter of an hour, not past it.
    const next = by > 0 ? Math.floor(minutes / 15) * 15 + 15 : Math.ceil(minutes / 15) * 15 - 15
    setTime(String(Math.min(180, Math.max(15, next))))
    setError(null)
  }
  return (
    <form
      className={styles.setup}
      onSubmit={(event) => {
        event.preventDefault()
        create()
      }}
    >
      <p className="page-lead">{t.lead}</p>
      <div>
        <Choice label={t.split} showLabel value={split} options={workoutSplits.map((value) => ({ value, label: value }))} onChange={setSplit} />
        <p className="field-note">{t[split]}</p>
      </div>
      <div>
        <Choice
          label={t.level}
          showLabel
          value={level}
          options={workoutLevels.map((value) => ({ value, label: nameIn(name, value) }))}
          onChange={setLevel}
        />
        <p className="field-note">{t.most(workoutExerciseLimits[level])}</p>
      </div>
      <div className={styles.time}>
        <NumberField
          whole
          label={t.time}
          unit={t.minutes}
          value={time}
          error={error === 'time' ? t.timeError : null}
          onChange={(value) => {
            setTime(value)
            setError(null)
          }}
        />
        <IconButton box label={t.less15} onClick={() => step(-15)}>
          <MinusIcon />
        </IconButton>
        <IconButton box label={t.more15} onClick={() => step(15)}>
          <PlusIcon />
        </IconButton>
      </div>
      {error === 'none' && <Note bad>{t.noneFits}</Note>}
      {data.state === 'failed' && (
        <Note bad action={<Button onClick={data.retry}>{t.retry}</Button>}>
          {t.loadFailed}
        </Note>
      )}
      {data.state === 'loading' ? (
        <Loading label={t.loading} />
      ) : (
        <Button type="submit" look="main" wide disabled={data.state !== 'ready'}>
          {t.create}
        </Button>
      )}
      {current && (
        <Button look="text" onClick={onClose}>
          {t.keep}
        </Button>
      )}
    </form>
  )
}

interface Result {
  name: string
  equipment: string
  suggestion: OverloadSuggestion
}

function Running({ session: current, onChange }: { session: Session; onChange: () => void }) {
  const t = useText(words)
  const name = useText(names)
  const rows = useRows()
  const today = useToday()
  const { routine, split, level } = current
  const [chosen, setChosen] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const exerciseName = useExerciseName()
  const loadOf = (weight: number) => (weight > 0 ? kg(weight) : t.noLoad)

  const done = useMemo(
    () => new Set(rows.workout_logs.filter((log) => log.performed_at.startsWith(today)).map((log) => log.exercise_name)),
    [rows.workout_logs, today],
  )
  const next = routine.data.find((exercise) => !done.has(exercise.name))
  const open = chosen === '' ? undefined : (chosen ?? next?.name)
  const finished = routine.data.filter((exercise) => done.has(exercise.name)).length
  const saved = rows.workout_plan_history.some((plan) => plan.id === current.savedId)

  const save = async () => {
    setSaving(true)
    try {
      const savedId = await saveWorkoutPlan(database(), split, level, routine)
      const latest = session.get()
      if (latest?.routine === routine) session.set({ ...latest, savedId })
      keepStorage()
    } catch (error) {
      console.error(error)
      notify(textNow(words).saveFailed, { bad: true })
    }
    setSaving(false)
  }
  const goOn = () => {
    setResult(null)
    setChosen(null)
    // The next exercise, once this one has folded up.
    requestAnimationFrame(() => {
      const item = list.current?.querySelector('[data-open]')
      item?.scrollIntoView({ block: 'start', behavior: isCalm() ? 'instant' : 'smooth' })
    })
  }

  return (
    <div className={styles.running}>
      <header>
        <div className={styles.title}>
          <h2 className="page-title">{split}</h2>
          <p className="dim">
            {t[split]}. {nameIn(name, level)}.
          </p>
        </div>
        <div className={styles.track} role="img" aria-label={t.progress(finished, routine.data.length)}>
          {routine.data.map((exercise) => (
            <i key={exercise.name} className={done.has(exercise.name) ? styles.past : exercise.name === open ? styles.now : ''} style={{ flexGrow: exercise.estimated_time_mins } as CSSProperties} />
          ))}
        </div>
        <p className={styles.state}>
          <b>{t.progress(finished, routine.data.length)}</b>
          <span className="dim">{t.estimated(routine.estimated_time, routine.target_time)}</span>
        </p>
        {routine.level_fallback_used && (
          <p className={styles.remark}>
            {t.otherLevels(nameIn(name, level).toLowerCase(), (routine.used_levels ?? []).map((used) => nameIn(name, used).toLowerCase()).join(', '))}
          </p>
        )}
        {routine.remaining_time > 0 && <p className={styles.remark}>{t.timeLeft(routine.remaining_time)}</p>}
        <div className={styles.tools}>
          <Button busy={saving} disabled={saved} onClick={save}>
            {saved && <CheckIcon />}
            {saved ? t.saved : t.save}
          </Button>
          <Button look="text" onClick={onChange}>
            {t.change}
          </Button>
        </div>
      </header>
      {!next && (
        <Note action={<Button onClick={() => navigate('history')}>{t.seeHistory}</Button>}>{t.allDone}</Note>
      )}
      <ol ref={list}>
        {routine.data.map((exercise, index) => {
          const isOpen = exercise.name === open
          const isDone = done.has(exercise.name)
          const last = lastLog(rows.workout_logs, exercise.name)
          return (
            <li key={exercise.name} data-open={isOpen || undefined} className={isOpen ? styles.open : ''}>
              <button type="button" className={styles.exercise} aria-expanded={isOpen} onClick={() => setChosen(isOpen ? '' : exercise.name)}>
                <span className={styles.index}>{isDone ? <CheckIcon /> : index + 1}</span>
                <b>{exerciseName(exercise.name)}</b>
                <small>
                  {exerciseName(exercise.name) !== exercise.name && `${exercise.name}. `}
                  {nameIn(name, exercise.muscle_group)}, {nameIn(name, exercise.equipment).toLowerCase()}, {exercise.estimated_time_mins} {t.minutes}
                </small>
                {!isOpen && last && <span className={styles.aim}>{isDone ? t.doneToday : loadOf(last.suggested_weight)}</span>}
              </button>
              {isOpen && (
                <div className={styles.body}>
                  <p className="dim">
                    {last ? t.lastTime(formatShortDay(last.performed_at.slice(0, 10)), loadOf(last.weight_kg), repsOf(last).join('/')) : exercise.equipment === 'Body Only' ? t.firstBody : t.firstTime}
                    {last && <br />}
                    {last && t.advice(loadOf(last.suggested_weight), last.suggested_reps)}
                  </p>
                  <Exercise
                    exercise={exercise}
                    session={current}
                    last={last}
                    onLogged={(suggestion) => setResult({ name: exercise.name, equipment: exercise.equipment, suggestion })}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {result && <NextTime {...result} onClose={goOn} />}
    </div>
  )
}

/** What to load next time, and why. */
export function NextTime({ name, equipment, suggestion, onClose }: Result & { onClose: () => void }) {
  const t = useText(words)
  const advice = useText(advices)
  const exerciseName = useExerciseName()
  const kind = barKind(equipment)
  const { next_weight, next_rep_target, action } = suggestion
  return (
    <Dialog
      title={t.nextTitle}
      onClose={onClose}
      actions={
        <Button look="main" onClick={onClose}>
          {t.ok}
        </Button>
      }
    >
      <p className="dim">{exerciseName(name)}</p>
      {kind && next_weight > 0 && <Barbell load={next_weight} kind={kind} />}
      <p className={styles.nextLine}>
        <strong className="big">{next_weight > 0 ? kg(next_weight) : t.noLoad}</strong>
        <span>{t.setsOf(next_rep_target)}</span>
      </p>
      <p>{advice[action] ?? suggestion.message}</p>
    </Dialog>
  )
}
