import { type CSSProperties, useMemo } from 'react'
import { useExerciseName } from '../../app/exerciseNames'
import { loadRecommendations, useLoaded } from '../../app/foodData'
import { formatNumber, formatShortDay, formatSigned, grams, kcal, kg, withUnit } from '../../app/format'
import { navigate } from '../../app/nav'
import { useLanguage } from '../../app/preferences'
import { database } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { addWater, setWater, dailyTotals, foodsOn, waterOn, weighIns } from '../../data/diary'
import { dayOrder } from '../../data/meals'
import type { AllRows, FoodLogRow } from '../../data/schema'
import { summarizeWeek, waterGlassMl, waterMaxMl, waterTargetMl, weeklyWeightChange } from '../../engine/dailyHabits'
import { addDays, type DayKey, dayToDate } from '../../engine/days'
import { SliceFill } from '../../slices'
import { Button, IconButton } from '../../ui/controls'
import { TrendChart } from '../../ui/figures'
import { MinusIcon, PlusIcon } from '../../ui/icons'
import { Explain, notify } from '../../ui/overlays'
import { Barbell } from '../workout/Barbell'
import { nameIn, names } from '../workout/names'
import { barKind } from '../workout/plates'
import { words } from './text'
import styles from './Bands.module.css'

interface Props {
  rows: Readonly<AllRows>
  today: DayKey
}

const kgOf = (value: number) => withUnit(formatNumber(value, 1), 'kg')
const signedKg = (value: number) => withUnit(formatSigned(value, 1), 'kg')

export function Water({ rows, today }: Props) {
  const t = useText(words)
  const ml = waterOn(rows, today)
  const full = Math.floor(ml / waterGlassMl)
  const goal = waterTargetMl / waterGlassMl
  const failed = (error: unknown) => {
    console.error(error)
    notify(textNow(words).failed, { bad: true })
  }
  const add = (delta: number) => void addWater(database(), today, delta).catch(failed)
  return (
    <section className={`band ${styles.water}`}>
      <h2 className="band-title">
        {t.water}
        <Explain title={t.water}>
          <p>{t.waterNote}</p>
        </Explain>
      </h2>
      <div className={styles.amount}>
        <p>
          <strong className="big">{formatNumber(ml)}</strong>
          <span className="dim">/{withUnit(formatNumber(waterTargetMl), 'ml')}</span>
        </p>
        <IconButton box label={t.waterRemove} disabled={ml === 0} onClick={() => add(-waterGlassMl)}>
          <MinusIcon />
        </IconButton>
        <Button aria-label={t.waterAdd} disabled={ml >= waterMaxMl} onClick={() => add(waterGlassMl)}>
          <PlusIcon />
          {withUnit(String(waterGlassMl), 'ml')}
        </Button>
      </div>
      <div className={styles.glasses}>
        {Array.from({ length: goal }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={t.waterGlass(i + 1, goal)}
            aria-pressed={i < full}
            style={{ '--full': Math.min(1, Math.max(0, ml / waterGlassMl - i)) } as CSSProperties}
            // The last full glass empties again; any other one is filled up to.
            onClick={() => void setWater(database(), today, (i + 1 === full ? i : i + 1) * waterGlassMl).catch(failed)}
          />
        ))}
        {full > goal && <b className="num">+{full - goal}</b>}
      </div>
      <p className="dim">{t.waterGlasses(full, withUnit(String(waterGlassMl), 'ml'))}</p>
    </section>
  )
}

export function Training({ rows, today }: Props) {
  const exerciseName = useExerciseName()
  const t = useText(words)
  const name = useText(names)
  const data = useLoaded(loadRecommendations)
  const { count, last, plan } = useMemo(() => {
    const newest = <Row extends { id: number }>(all: readonly Row[], at: (row: Row) => string) =>
      all.reduce<Row | null>((a, b) => (a && (at(a) > at(b) || (at(a) === at(b) && a.id > b.id)) ? a : b), null)
    return {
      count: new Set(rows.workout_logs.filter((log) => log.performed_at.startsWith(today)).map((log) => log.exercise_name)).size,
      last: newest(rows.workout_logs, (log) => log.performed_at),
      plan: newest(rows.workout_plan_history, (saved) => saved.created_at),
    }
  }, [rows.workout_logs, rows.workout_plan_history, today])
  const equipment = data.state === 'ready' ? data.value.exercises.find((each) => each.name === last?.exercise_name)?.equipment : undefined
  const kind = barKind(equipment)
  return (
    <section className="band">
      <h2 className="band-title">{t.training}</h2>
      {last && (
        <div className={styles.next}>
          {kind && last.suggested_weight > 0 && <Barbell load={last.suggested_weight} kind={kind} />}
          <p className={styles.line}>
            {last.suggested_weight > 0 && <strong className="big">{kg(last.suggested_weight)}</strong>}
            <span>{t.reps(last.suggested_reps)}</span>
          </p>
          <p>
            {t.next}: {exerciseName(last.exercise_name)}
          </p>
        </div>
      )}
      <p className="dim">{count ? t.exercises(count) : t.noExercise}</p>
      {plan && <p className="dim">{t.lastWorkout(`${nameIn(name, plan.split)}, ${nameIn(name, plan.level).toLowerCase()}`, formatShortDay(plan.created_at.slice(0, 10)))}</p>}
      <Button className={styles.go} onClick={() => navigate('workout')}>
        {last || plan ? t.openWorkout : t.makeWorkout}
      </Button>
    </section>
  )
}

/** Seven stacks on one scale, the target drawn across them. */
export function Week({ rows, today, target }: Props & { target: number | null }) {
  const t = useText(words)
  const language = useLanguage()
  const { week, days } = useMemo(() => {
    const start = addDays(today, -6)
    const totals = dailyTotals(rows, start, today)
    const inOrder = (foods: FoodLogRow[]) => foods.sort((a, b) => dayOrder.indexOf(a.meal) - dayOrder.indexOf(b.meal) || a.id - b.id)
    return {
      week: summarizeWeek({
        dailyTotals: totals,
        trainedDays: rows.workout_logs.map((log) => log.performed_at.slice(0, 10)),
        weights: weighIns(rows, 30),
        today,
      }),
      days: Array.from({ length: 7 }, (_, i) => {
        const day = addDays(start, i)
        return { day, kcal: totals.get(day)?.calories ?? 0, foods: inOrder(foodsOn(rows, day)) }
      }),
    }
  }, [rows, today])
  const { loggedDays, trainingDays, weightChange } = week
  const letter = new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', { weekday: language === 'vi' ? 'narrow' : 'short' })
  const highest = Math.max(target ?? 0, ...days.map((day) => day.kcal), 1)
  const empty = loggedDays === 0 && trainingDays === 0 && !weightChange
  return (
    <section className="band">
      <h2 className="band-title">
        {t.week}
        {!empty && <span className={styles.aside}>{t.weekLogged(loggedDays)}</span>}
      </h2>
      {empty ? (
        <p className="dim">{t.weekEmpty}</p>
      ) : (
        <>
          {loggedDays > 0 && (
            <ol className={styles.week} style={{ '--target': target ? target / highest : 0 } as CSSProperties}>
              {target !== null && <i className={styles.target} aria-hidden="true" />}
              {days.map(({ day, kcal: eaten, foods }) => (
                <li key={day} aria-current={day === today ? 'date' : undefined} aria-label={`${formatShortDay(day)}: ${kcal(eaten)}`}>
                  <div className={styles.column}>
                    <span className={target !== null && eaten > target ? styles.over : undefined} style={{ height: `${(eaten / highest) * 100}%` }}>
                      <SliceFill foods={foods} />
                    </span>
                  </div>
                  {letter.format(dayToDate(day))}
                </li>
              ))}
            </ol>
          )}
          <dl className={styles.facts}>
            {loggedDays > 0 && (
              <>
                <div>
                  <dt>{t.weekAverage}</dt>
                  <dd>{kcal(week.averageCalories)}</dd>
                  {target !== null && loggedDays >= 3 && <dd>{t.weekVsTarget(withUnit(formatSigned(week.averageCalories - target), 'kcal'))}</dd>}
                </div>
                <div>
                  <dt>{t.weekProtein}</dt>
                  <dd>{grams(week.averageProtein, 1)}</dd>
                </div>
              </>
            )}
            <div>
              <dt>{t.weekTraining}</dt>
              <dd>{trainingDays}</dd>
            </div>
            {weightChange && (
              <div>
                <dt>{t.weekWeight(formatShortDay(weightChange.since))}</dt>
                <dd>{signedKg(weightChange.kg)}</dd>
              </div>
            )}
          </dl>
        </>
      )}
    </section>
  )
}

export function Weight({ rows }: { rows: Readonly<AllRows> }) {
  const t = useText(words)
  const weights = useMemo(() => weighIns(rows, 30), [rows])
  const change = weeklyWeightChange(weights)
  const [latest] = weights
  const points = weights.toReversed().map(({ day, kg }) => ({ day, value: kg }))
  return (
    <section className="band">
      <h2 className="band-title">{t.weight}</h2>
      {latest ? (
        <p className={styles.line}>
          <strong className="big">{kgOf(latest.kg)}</strong>
          <span>{change ? t.weightChange(signedKg(change.kg), formatShortDay(change.since)) : t.weighed(formatShortDay(latest.day))}</span>
        </p>
      ) : (
        <p className="dim">{t.noWeights}</p>
      )}
      {points.length > 1 && (
        <TrendChart
          points={points}
          minPad={0.5}
          format={(value) => formatNumber(value, 1)}
          label={t.weightChart(points.length, kg(points[0]!.value), kg(latest!.kg))}
          height={96}
        />
      )}
      <Button className={styles.go} onClick={() => navigate('profile')}>
        {t.logWeight}
      </Button>
    </section>
  )
}
