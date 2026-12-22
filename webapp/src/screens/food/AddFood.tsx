import { useMemo, useState } from 'react'
import { formatShortDay, kcal } from '../../app/format'
import { useLanguage } from '../../app/preferences'
import { useRows, useToday } from '../../app/store'
import { useText } from '../../app/text'
import { favorites } from '../../data/diary'
import { dayOrder, mealAt } from '../../data/meals'
import type { FoodValues, MealSlot } from '../../data/schema'
import type { DayKey } from '../../engine/days'
import type { FoodEntry } from '../../food'
import { Slices } from '../../slices'
import { Choice } from '../../ui/controls'
import { PlusIcon } from '../../ui/icons'
import { Sheet } from '../../ui/overlays'
import { AmountSheet } from './Amount'
import styles from './food.module.css'
import { FoodFinder } from './FoodFinder'
import { logFoods } from './log'
import { ManualSheet } from './Manual'
import { type QuickFood, recentDishes } from './portions'
import { names, words } from './text'

/** Search, recent, favourites and manual entry; writes to the diary itself. */
export function AddFoodSheet({ day, meal: firstMeal, onClose }: { day: DayKey; meal?: MealSlot; onClose: () => void }) {
  const t = useText(words)
  const { inMeal, mealsShort } = useText(names)
  const today = useToday()
  const [meal, setMeal] = useState<MealSlot>(() => firstMeal ?? mealAt(new Date().getHours()))
  const [picked, setPicked] = useState<FoodEntry | null>(null)
  const [manual, setManual] = useState<string | null>(null)

  const log = async (foods: FoodValues[], name: string) => {
    if (await logFoods(day, foods.map((food) => ({ meal, food })), t.added(name, inMeal[meal]))) onClose()
  }
  return (
    <>
      <Sheet title={day === today ? t.addTo(inMeal[meal]) : t.addToOn(inMeal[meal], formatShortDay(day))} onClose={onClose} tall>
        <FoodFinder
          before={
            <Choice label={t.meal} value={meal} options={dayOrder.map((value) => ({ value, label: mealsShort[value] }))} onChange={setMeal} />
          }
          idle={<Quick onLog={log} />}
          onPick={setPicked}
          onManual={setManual}
        />
      </Sheet>
      {picked && <AmountSheet key={picked.id} entry={picked} day={day} meal={meal} onLog={log} onClose={() => setPicked(null)} />}
      {manual !== null && <ManualSheet name={manual} meal={meal} onLog={log} onClose={() => setManual(null)} />}
    </>
  )
}

function Quick({ onLog }: { onLog: (foods: FoodValues[], name: string) => Promise<unknown> }) {
  const t = useText(words)
  const language = useLanguage()
  const rows = useRows()
  const [starred, recent] = useMemo(() => {
    const starred = favorites(rows, language).map((food): QuickFood => ({ name: food.food_name, foods: [food], calories: food.calories }))
    return [starred, recentDishes(rows, new Set(starred.map((food) => food.name)))]
  }, [rows, language])
  if (starred.length + recent.length === 0) return null
  return (
    <div className={styles.quick}>
      <p className={styles.hint}>{t.quickHint}</p>
      <QuickRows title={t.favourites} foods={starred} onLog={onLog} />
      <QuickRows title={t.recent} foods={recent} onLog={onLog} />
    </div>
  )
}

function QuickRows({ title, foods, onLog }: { title: string; foods: QuickFood[]; onLog: (foods: FoodValues[], name: string) => Promise<unknown> }) {
  const t = useText(words)
  const [all, setAll] = useState(false)
  const [busy, setBusy] = useState(false)
  if (foods.length === 0) return null
  const few = 8
  return (
    <section>
      <h3 className={styles.listTitle}>{title}</h3>
      <ul>
        {foods.slice(0, all ? undefined : few).map((food) => (
          <li key={food.name}>
            <button
              type="button"
              className={`${styles.row} ${styles.quickRow}`}
              disabled={busy}
              aria-label={t.addNow(food.name, kcal(food.calories))}
              onClick={async () => {
                setBusy(true)
                await onLog(food.foods, food.name)
                setBusy(false)
              }}
            >
              <Slices foods={food.foods} size={40} />
              <span className={styles.rowName}>
                <b>{food.name}</b>
              </span>
              <span className={styles.rowValue}>{kcal(food.calories)}</span>
              <PlusIcon />
            </button>
          </li>
        ))}
      </ul>
      {!all && foods.length > few && (
        <button type="button" className="btn text" onClick={() => setAll(true)}>
          {t.showAll(foods.length)}
        </button>
      )}
    </section>
  )
}
