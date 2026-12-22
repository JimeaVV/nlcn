import { useMemo, useState } from 'react'
import { useExerciseName } from '../../app/exerciseNames'
import { loadRecommendations, useLoaded } from '../../app/foodData'
import { formatDay, formatNumber, formatShortDay, formatTimestamp, inputNumber, kg, withUnit } from '../../app/format'
import { navigate } from '../../app/nav'
import { database, useRows } from '../../app/store'
import { useText } from '../../app/text'
import { deleteHistory, type HistoryTable } from '../../data/diary'
import type { WorkoutLogRow, WorkoutPlanRow } from '../../data/schema'
import type { OverloadAction } from '../../engine/fitness'
import { Button, Note, SelectField } from '../../ui/controls'
import { TrendChart } from '../../ui/figures'
import { DeleteIcon } from '../../ui/icons'
import { ConfirmDialog, Sheet } from '../../ui/overlays'
import { Barbell } from './Barbell'
import { nameIn, names } from './names'
import { barKind } from './plates'
import { newestFirst, parseRoutine, progressOf, repsOf, session, totalReps, volume } from './session'
import { advices, words } from './text'
import styles from './History.module.css'

const page = 20

export function History() {
  const t = useText(words)
  const exerciseName = useExerciseName()
  const name = useText(names)
  const rows = useRows()
  const logs = useMemo(() => newestFirst(rows.workout_logs), [rows.workout_logs])
  const plans = useMemo(
    () => [...rows.workout_plan_history].sort((a, b) => (a.created_at === b.created_at ? b.id - a.id : a.created_at < b.created_at ? 1 : -1)),
    [rows.workout_plan_history],
  )
  const [shown, setShown] = useState(page)
  const [open, setOpen] = useState<{ log: WorkoutLogRow } | { plan: WorkoutPlanRow } | null>(null)

  return (
    <div className={styles.history}>
      {logs.length > 0 && <Progress logs={logs} />}
      <section className="band">
        <h2 className="band-title">{t.logs}</h2>
        {logs.length === 0 && <p className="dim">{t.noLogs}</p>}
        <ul className={styles.list}>
          {logs.slice(0, shown).map((log) => (
            <li key={log.id}>
              <button type="button" onClick={() => setOpen({ log })}>
                <b>{exerciseName(log.exercise_name)}</b>
                <span>{formatShortDay(log.performed_at.slice(0, 10))}</span>
                <small>
                  {log.weight_kg > 0 ? kg(log.weight_kg) : t.noLoad} × {repsOf(log).join('/')}, {nameIn(name, log.difficulty).toLowerCase()}
                </small>
                <small>{t.nextShort(log.suggested_weight > 0 ? kg(log.suggested_weight) : t.noLoad.toLowerCase(), log.suggested_reps)}</small>
              </button>
            </li>
          ))}
        </ul>
        {logs.length > shown && <Button onClick={() => setShown(shown + 100)}>{t.more(Math.min(100, logs.length - shown))}</Button>}
      </section>
      <section className="band">
        <h2 className="band-title">{t.plans}</h2>
        {plans.length === 0 && <p className="dim">{t.noPlans}</p>}
        <ul className={styles.list}>
          {plans.map((plan) => (
            <li key={plan.id}>
              <button type="button" onClick={() => setOpen({ plan })}>
                <b>
                  {plan.split}, {nameIn(name, plan.level).toLowerCase()}
                </b>
                <span />
                <small>{t.planLine(plan.estimated_time, formatTimestamp(plan.created_at))}</small>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {open && 'log' in open && <LogSheet log={open.log} onClose={() => setOpen(null)} />}
      {open && 'plan' in open && <PlanSheet plan={open.plan} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Progress({ logs }: { logs: readonly WorkoutLogRow[] }) {
  const t = useText(words)
  const exerciseName = useExerciseName()
  const { exercises, start } = useMemo(() => progressOf(logs), [logs])
  const [picked, setPicked] = useState<string | null>(null)
  const name = picked !== null && exercises.includes(picked) ? picked : start!
  const own = logs.filter((log) => log.exercise_name === name).toReversed()
  const first = own[0]!
  const last = own.at(-1)!
  const byReps = own.every((log) => log.weight_kg === 0)
  const valueOf = (log: WorkoutLogRow) => (byReps ? totalReps(log) : log.weight_kg)
  const format = (value: number) => (byReps ? withUnit(String(value), t.reps) : withUnit(inputNumber(value), 'kg'))
  const dayOf = (log: WorkoutLogRow) => log.performed_at.slice(0, 10)
  const kilos = (value: number) => withUnit(formatNumber(value), 'kg')
  return (
    <section className={styles.progress}>
      <h2 className="band-title">{t.progressTitle}</h2>
      <SelectField label={t.exercise} value={name} options={exercises.map((value) => ({ value, label: exerciseName(value) }))} onChange={setPicked} />
      {own.length < 2 ? (
        <p className="dim">{t.needTwo}</p>
      ) : (
        <>
          <TrendChart
            points={own.map((log) => ({ day: dayOf(log), value: valueOf(log) }))}
            minPad={byReps ? 2 : 0.5}
            format={format}
            label={t.chart(exerciseName(name), own.length, formatDay(dayOf(first)), format(valueOf(first)), formatDay(dayOf(last)), format(valueOf(last)))}
            height={150}
          />
          <p>
            {byReps
              ? t.repsSummary(String(totalReps(first)), String(totalReps(last)))
              : t.summary(kg(first.weight_kg), kg(last.weight_kg), kilos(volume(first)), kilos(volume(last)))}
          </p>
        </>
      )}
    </section>
  )
}

function Delete({ table, id, question, onDeleted }: { table: HistoryTable; id: number; question: string; onDeleted: () => void }) {
  const t = useText(words)
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button onClick={() => setAsking(true)}>
        <DeleteIcon />
        {t.remove}
      </Button>
      {asking && (
        <ConfirmDialog
          title={question}
          confirm={t.remove}
          onClose={() => setAsking(false)}
          onConfirm={async () => {
            await deleteHistory(database(), table, id)
            onDeleted()
          }}
        >
          <p>{t.noUndo}</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function LogSheet({ log, onClose }: { log: WorkoutLogRow; onClose: () => void }) {
  const t = useText(words)
  const exerciseName = useExerciseName()
  const advice = useText(advices)
  const name = useText(names)
  const data = useLoaded(loadRecommendations)
  const equipment = data.state === 'ready' ? data.value.exercises.find((exercise) => exercise.name === log.exercise_name)?.equipment : undefined
  const kind = barKind(equipment)
  return (
    <Sheet
      title={exerciseName(log.exercise_name)}
      onClose={onClose}
      foot={<Delete table="workout_logs" id={log.id} question={t.removeLog} onDeleted={onClose} />}
    >
      <div className={styles.log}>
        <p className="dim">{formatTimestamp(log.performed_at)}</p>
        <p>
          {log.weight_kg > 0 ? kg(log.weight_kg) : t.noLoad} × {repsOf(log).join('/')}, {nameIn(name, log.difficulty).toLowerCase()}
        </p>
        <h3>{t.nextTitle}</h3>
        {kind && log.suggested_weight > 0 && <Barbell load={log.suggested_weight} kind={kind} />}
        <p className={styles.nextLine}>
          <strong className="big">{log.suggested_weight > 0 ? kg(log.suggested_weight) : t.noLoad}</strong>
          <span>{t.setsOf(log.suggested_reps)}</span>
        </p>
        <p>{advice[log.action as OverloadAction] ?? log.suggestion_message}</p>
      </div>
    </Sheet>
  )
}

function PlanSheet({ plan, onClose }: { plan: WorkoutPlanRow; onClose: () => void }) {
  const t = useText(words)
  const exerciseName = useExerciseName()
  const name = useText(names)
  const routine = useMemo(() => parseRoutine(plan.exercises_json), [plan.exercises_json])
  const use = () => {
    session.set({ split: plan.split, level: plan.level, routine: routine!, savedId: plan.id, drafts: session.get()?.drafts ?? {} })
    onClose()
    navigate('workout')
  }
  return (
    <Sheet
      title={`${plan.split}, ${nameIn(name, plan.level).toLowerCase()}`}
      onClose={onClose}
      foot={
        <div className={styles.foot}>
          <Delete table="workout_plan_history" id={plan.id} question={t.removePlan} onDeleted={onClose} />
          {routine && (
            <Button look="main" onClick={use}>
              {t.use}
            </Button>
          )}
        </div>
      }
    >
      <p className="dim">{t.planLine(plan.estimated_time, formatTimestamp(plan.created_at))}</p>
      {routine ? (
        <ol className={styles.exercises}>
          {routine.data.map((exercise, index) => (
            <li key={index}>
              <span className="num">{index + 1}</span>
              <b>{exerciseName(exercise.name)}</b>
              <small>
                {nameIn(name, exercise.muscle_group)}, {nameIn(name, exercise.equipment).toLowerCase()}, {exercise.estimated_time_mins} {t.minutes}
              </small>
            </li>
          ))}
        </ol>
      ) : (
        <Note bad>{t.broken}</Note>
      )}
    </Sheet>
  )
}
