import { type RefCallback, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { formatNumber, formatShortDay, formatWeekday, kcal } from '../../app/format'
import { navigate } from '../../app/nav'
import { isCalm } from '../../app/preferences'
import { database, useRows, useToday } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { deleteFoods, foodsOn, getProfile, undeleteFoods } from '../../data/diary'
import { mealAt } from '../../data/meals'
import type { AllRows, MealSlot } from '../../data/schema'
import { loggingStreak } from '../../engine/dailyHabits'
import { energyShares, estimateMacroTargets, type MacroTargets, sumTotals, type Totals } from '../../engine/macroSplit'
import { calculateNutritionTargets } from '../../engine/nutritionTargets'
import { Button } from '../../ui/controls'
import { MacroBars } from '../../ui/figures'
import { DeleteIcon, PlusIcon } from '../../ui/icons'
import { Explain, notify } from '../../ui/overlays'
import { AddFoodSheet } from '../food/AddFood'
import { Training, Water, Week, Weight } from './Bands'
import { type Dish, dishesOf, headOf, type Open } from './core'
import { DayCore, type Sizes } from './DayCore'
import { words } from './text'
import styles from './Today.module.css'

type Targets = { kcal: number; macros: MacroTargets } | 'none' | 'bad'

function targetsOf(rows: Readonly<AllRows>): Targets {
  const profile = getProfile(rows)
  if (!profile) return 'none'
  try {
    const targets = calculateNutritionTargets(profile)
    return { kcal: targets.target_calories, macros: estimateMacroTargets(targets.target_calories, targets.protein_target) }
  } catch {
    return 'bad'
  }
}

export default function Today() {
  const t = useText(words)
  const rows = useRows()
  const today = useToday()
  const { wide, sizes, summaryBox } = useSizes()
  const foods = useMemo(() => foodsOn(rows, today), [rows, today])
  const dishes = useMemo(() => dishesOf(foods), [foods])
  const targets = useMemo(() => targetsOf(rows), [rows])
  const target = typeof targets === 'object' ? targets.kcal : null
  const [wanted, setOpen] = useState<Open>(null)
  const [adding, setAdding] = useState<{ meal: MealSlot } | null>(null)
  const eaten = sumTotals(foods)

  // What was open may be gone: removed here, in the diary, or past midnight.
  const openDish = wanted && 'dish' in wanted ? dishes.find((dish) => dish.key === wanted.dish) : undefined
  const open = openDish || (wanted && 'meal' in wanted && dishes.some((dish) => dish.meal === wanted.meal)) ? wanted : null

  const remove = async (dish: Dish) => {
    try {
      const gone = await deleteFoods(database(), dish.layers.map((layer) => layer.row.id))
      setOpen(null)
      const undo = () => void undeleteFoods(database(), gone).catch(failed)
      notify(textNow(words).removed(dish.name), { action: { label: textNow(words).undo, run: undo } })
    } catch (error) {
      failed(error)
    }
  }

  const summary = <Summary eaten={eaten} targets={targets} box={summaryBox} />
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>
          {formatWeekday(today)} {formatShortDay(today)}
        </h1>
        <Streak rows={rows} today={today} logged={foods.length > 0} />
        {wide && summary}
      </header>
      <section className={styles.day} aria-label={t.stackBody}>
        <DayCore
          dishes={dishes}
          target={target}
          sizes={sizes}
          open={open}
          setOpen={setOpen}
          onAdd={(meal) => setAdding({ meal })}
        >
          {!wide && summary}
        </DayCore>
        <div className={styles.actions}>
          {openDish ? (
            <>
              <Button onClick={() => remove(openDish)}>
                <DeleteIcon />
                {t.remove}
              </Button>
              <Button look="text" onClick={() => navigate('diary')}>
                {t.diary}
              </Button>
            </>
          ) : (
            <Button look={target === null ? 'quiet' : 'main'} wide onClick={() => setAdding({ meal: mealAt(new Date().getHours()) })}>
              <PlusIcon />
              {t.addFood}
            </Button>
          )}
        </div>
        <Sources eaten={eaten} />
      </section>
      <div className={styles.more}>
        <Water rows={rows} today={today} />
        <Training rows={rows} today={today} />
        <Week rows={rows} today={today} target={target} />
        <Weight rows={rows} />
      </div>
      {adding && <AddFoodSheet day={today} meal={adding.meal} onClose={() => setAdding(null)} />}
    </div>
  )
}

function failed(error: unknown) {
  console.error(error)
  notify(textNow(words).failed, { bad: true })
}

function Streak({ rows, today, logged }: { rows: Readonly<AllRows>; today: string; logged: boolean }) {
  const t = useText(words)
  const days = useMemo(() => loggingStreak(rows.food_log.map((row) => row.logged_date), today), [rows.food_log, today])
  return <p className={logged ? styles.kept : undefined}>{days === 0 ? t.streakNone : logged ? t.streak(days) : t.streakKeep(days)}</p>
}

/** The number the day is read by, and the macros under it. */
function Summary({ eaten, targets, box }: { eaten: Totals; targets: Targets; box: RefCallback<HTMLDivElement> }) {
  const t = useText(words)
  const set = typeof targets === 'object'
  const left = set ? targets.kcal - eaten.calories : 0
  const over = left < 0
  const value = useCounting(set ? Math.abs(left) : eaten.calories)
  if (!set && eaten.calories === 0) {
    return (
      <div ref={box} className={styles.summary}>
        <h2>{t.noTarget}</h2>
        <p className={styles.why}>{targets === 'bad' ? t.badTarget : t.noTargetBody}</p>
        <Button look="main" onClick={() => navigate('profile')}>
          {targets === 'bad' ? t.fixTarget : t.setTarget}
        </Button>
      </div>
    )
  }
  return (
    <div ref={box} className={`${styles.summary} ${over ? styles.over : ''} ${set ? '' : styles.unset}`}>
      <p>{!set ? t.eaten : over ? t.over : t.left}</p>
      <p className={styles.number}>
        <strong className={value >= 9999.5 ? styles.long : undefined}>{formatNumber(value)}</strong>
        <span>{over && set ? `kcal ${t.ofTarget(formatNumber(targets.kcal))}` : 'kcal'}</span>
      </p>
      <MacroBars eaten={eaten} targets={set ? targets.macros : null} />
      {!set && (
        <Button look="main" onClick={() => navigate('profile')}>
          {targets === 'bad' ? t.fixTarget : t.setTarget}
        </Button>
      )}
    </div>
  )
}

/** Where the energy of the day came from. */
function Sources({ eaten }: { eaten: Totals }) {
  const t = useText(words)
  const shares = energyShares(eaten)
  const percent = (value: number) => `${formatNumber(value)}%`
  return (
    <div className={styles.sources}>
      <p>{shares ? t.sources(kcal(eaten.calories), percent(shares.carbs), percent(shares.protein), percent(shares.fat)) : t.nothingYet}</p>
      <Explain title={t.macroTitle}>
        <p>{t.stackBody}</p>
        <p>{t.macroBody}</p>
      </Explain>
      {shares && (
        <span className={styles.shares} aria-hidden="true">
          {(['carbs', 'protein', 'fat'] as const).map((key) => (
            <i key={key} style={{ flexGrow: shares[key], background: `var(--${key})` }} />
          ))}
        </span>
      )}
    </div>
  )
}

/** Counts to a new value once the slice has landed. */
function useCounting(value: number): number {
  const [shown, setShown] = useState(value)
  const current = useRef(value)
  useEffect(() => {
    const from = current.current
    if (from === value) return
    if (isCalm()) {
      current.current = value
      setShown(value)
      return
    }
    const start = performance.now() + 200
    let frame = requestAnimationFrame(function step(now) {
      const share = Math.min(1, Math.max(0, (now - start) / 420))
      current.current = share === 1 ? value : from + (value - from) * (1 - (1 - share) ** 3)
      setShown(current.current)
      if (share < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return shown
}

/**
 * The stack fills the first screen; a phone's address bar coming and going
 * does not resize it. The rows start under the summary, however many lines its
 * number and its words take.
 */
function useSizes(): { wide: boolean; sizes: Sizes; summaryBox: RefCallback<HTMLDivElement> } {
  const [end, setEnd] = useState(0)
  const summaryBox = useCallback((element: HTMLDivElement | null) => {
    if (!element) return
    const measure = () => element.offsetParent && setEnd(element.offsetTop + element.offsetHeight)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(element)
    return () => watch.disconnect()
  }, [])
  const [box, setBox] = useState(() => ({ width: innerWidth, height: innerHeight }))
  const measure = useCallback(() => {
    setBox((old) => (old.width === innerWidth && Math.abs(old.height - innerHeight) < 120 ? old : { width: innerWidth, height: innerHeight }))
  }, [])
  useLayoutEffect(() => {
    addEventListener('resize', measure)
    measure()
    return () => removeEventListener('resize', measure)
  }, [measure])
  const fitted = useMemo(() => {
    const { width, height } = box
    const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value))
    if (width >= 1100) {
      const sizes = { height: between(480, height - 290, 720), side: 172, well: 290, rowHeight: 62, partHeight: 58, headroom: 0, maxRows: 7 }
      return { wide: true, sizes }
    }
    if (width >= 700) {
      return { wide: false, sizes: { height: 600, side: 150, well: 250, rowHeight: 60, partHeight: 58, headroom: Math.max(270, end + 10 - headOf(150)), maxRows: 6 } }
    }
    const small = width < 380
    const sizes = {
      height: between(400, height - 330, 500),
      side: small ? 66 : 74,
      well: small ? 118 : 132,
      rowHeight: 52,
      partHeight: 50,
      headroom: Math.max(238, end + 8 - headOf(small ? 66 : 74)),
      maxRows: 5,
    }
    return { wide: false, sizes }
  }, [box, end])
  return { ...fitted, summaryBox }
}
