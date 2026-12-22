import { useRef, useState } from 'react'
import { formatDay, formatNumber, formatWeekday, grams, kcal } from '../../app/format'
import { navigate } from '../../app/nav'
import { useLanguage } from '../../app/preferences'
import { database, useRows, useToday } from '../../app/store'
import { useText } from '../../app/text'
import { addFavorite, deleteFoods, foodsOn, removeFavorite, undeleteFoods } from '../../data/diary'
import { dayOrder, type FoodGroup, groupFoods } from '../../data/meals'
import type { FoodLogRow, MealSlot } from '../../data/schema'
import { addDays, isDayKey } from '../../engine/days'
import { energyShares, sumTotals } from '../../engine/macroSplit'
import { Slices } from '../../slices'
import { Button, IconButton } from '../../ui/controls'
import { MacroBars } from '../../ui/figures'
import { BackIcon, CopyIcon, DeleteIcon, DownIcon, EditIcon, NextIcon, PlusIcon, StarFilledIcon, StarIcon } from '../../ui/icons'
import { Explain, notify } from '../../ui/overlays'
import { AddFoodSheet } from './AddFood'
import { useDay } from './day'
import { EditSheet } from './Edit'
import styles from './diary.module.css'
import { failed, logFoods } from './log'
import { names, words } from './text'
import { Week } from './Week'

export function Diary() {
  const t = useText(words)
  const { inMeal } = useText(names)
  const language = useLanguage()
  const today = useToday()
  const rows = useRows()
  // Null follows today past midnight.
  const [picked, setPicked] = useState<string | null>(null)
  const day = picked !== null && picked < today ? picked : today
  const setDay = (next: string) => setPicked(next >= today ? null : next)
  const [adding, setAdding] = useState<MealSlot | 'now' | null>(null)
  const [busy, setBusy] = useState(false)
  const date = useRef<HTMLInputElement>(null)
  const now = useDay(day)
  const groups = groupFoods(now.foods)
  const yesterday = day === today ? groupFoods(foodsOn(rows, addDays(today, -1))) : []

  const copy = async (from: FoodGroup[], meal: MealSlot) => {
    setBusy(true)
    const foods = from.flatMap((group) => group.foods.map(({ row }) => ({ meal, food: row })))
    await logFoods(today, foods, t.copied(from.length, inMeal[meal]))
    setBusy(false)
  }

  return (
    <>
      <div className={styles.day}>
        <IconButton label={t.previousDay} onClick={() => setDay(addDays(day, -1))}>
          <BackIcon />
        </IconButton>
        <div className={styles.dayName}>
          <h1 className="page-title">{day === today ? t.today : day === addDays(today, -1) ? t.yesterday : formatWeekday(day, language)}</h1>
          <p className="dim num">
            {day >= addDays(today, -1) && `${formatWeekday(day, language)}, `}
            {formatDay(day)}
          </p>
          <input
            ref={date}
            type="date"
            aria-label={t.pickDay}
            title={t.pickDay}
            value={day}
            max={today}
            onChange={(event) => isDayKey(event.target.value) && setDay(event.target.value)}
            onClick={() => {
              try {
                date.current?.showPicker()
              } catch {
                // The field still opens by itself on phones.
              }
            }}
          />
        </div>
        <IconButton label={t.nextDay} disabled={day === today} onClick={() => setDay(addDays(day, 1))}>
          <NextIcon />
        </IconButton>
      </div>

      <div className={styles.columns}>
        <div className={styles.aside}>
          <Week day={day} today={today} target={now.target} onPick={setDay} />
          <Summary now={now} />
        </div>
        <div>
          {dayOrder.map((meal) => {
            const own = groups.filter((group) => group.meal === meal)
            const before = yesterday.filter((group) => group.meal === meal)
            return (
              <Meal
                key={meal}
                meal={meal}
                groups={own}
                busy={busy}
                onAdd={() => setAdding(meal)}
                onCopy={day !== today && own.length > 0 ? () => copy(own, meal) : undefined}
                repeat={
                  own.length === 0 && before.length > 0
                    ? { count: before.length, calories: before.reduce((sum, group) => sum + group.calories, 0), run: () => copy(before, meal) }
                    : undefined
                }
              />
            )
          })}
        </div>
      </div>
      <div className={styles.add}>
        <Button look="main" onClick={() => setAdding('now')}>
          <PlusIcon />
          {t.addFood}
        </Button>
      </div>
      {adding && <AddFoodSheet day={day} {...(adding !== 'now' && { meal: adding })} onClose={() => setAdding(null)} />}
    </>
  )
}

function Summary({ now }: { now: ReturnType<typeof useDay> }) {
  const t = useText(words)
  const { eaten, goal, target, macros } = now
  const left = target === null ? null : target - eaten.calories
  const shares = energyShares(eaten)
  return (
    <section className={styles.summary}>
      <div className={left !== null && left < 0 ? styles.isOver : ''}>
        <p className="dim">{left === null ? t.eaten : left < 0 ? t.over : t.left}</p>
        <p className={styles.number}>
          <b>{formatNumber(left === null ? eaten.calories : Math.abs(left))}</b> kcal
        </p>
      </div>
      <MacroBars eaten={eaten} targets={macros} />
      <div className={styles.summaryNote}>
        {target !== null ? (
          <>
            <p>
              {t.eatenOf(formatNumber(eaten.calories), formatNumber(target))}
              {shares && `. ${t.share(formatNumber(shares.carbs), formatNumber(shares.protein), formatNumber(shares.fat))}`}.
            </p>
            <Explain title={t.macroTitle}>
              <p>{t.macroInfo}</p>
            </Explain>
          </>
        ) : (
          <>
            <p>{goal.issue ? t.badTarget : t.noTarget}</p>
            <Button look="text" onClick={() => navigate('profile')}>
              {t.openProfile}
            </Button>
          </>
        )}
      </div>
    </section>
  )
}

function Meal({
  meal,
  groups,
  busy,
  onAdd,
  onCopy,
  repeat,
}: {
  meal: MealSlot
  groups: FoodGroup[]
  busy: boolean
  onAdd: () => void
  onCopy?: (() => void) | undefined
  repeat?: { count: number; calories: number; run: () => void } | undefined
}) {
  const t = useText(words)
  const { meals, inMeal } = useText(names)
  return (
    <section className={styles.meal}>
      <header>
        <h2>{meals[meal]}</h2>
        {groups.length > 1 && <span className="num">{kcal(groups.reduce((sum, group) => sum + group.calories, 0))}</span>}
        <IconButton label={t.addToMeal(inMeal[meal])} onClick={onAdd}>
          <PlusIcon />
        </IconButton>
      </header>
      {groups.length === 0 ? (
        repeat ? (
          <Button wide disabled={busy} onClick={repeat.run}>
            {t.repeat(repeat.count, kcal(repeat.calories))}
          </Button>
        ) : (
          <p className="dim">{t.emptyMeal}</p>
        )
      ) : (
        <ul>
          {groups.map((group) => (
            <GroupRow key={group.key} group={group} />
          ))}
        </ul>
      )}
      {onCopy && (
        <Button look="text" disabled={busy} onClick={onCopy}>
          <CopyIcon />
          {t.copyMeal}
        </Button>
      )}
    </section>
  )
}

async function remove(rows: readonly FoodLogRow[], message: string, undo: string) {
  try {
    const deleted = await deleteFoods(
      database(),
      rows.map((row) => row.id),
    )
    notify(message, { action: { label: undo, run: () => void undeleteFoods(database(), deleted).catch(failed) } })
  } catch (error) {
    failed(error)
  }
}

function useFavourite(row: FoodLogRow) {
  const t = useText(words)
  const name = row.food_name
  const starred = useRows().favorite_food.some((food) => food.food_name === name)
  const toggle = () =>
    void (starred ? removeFavorite(database(), name) : addFavorite(database(), row)).then(
      () => notify(starred ? t.favouriteRemoved(name) : t.favouriteAdded(name)),
      failed,
    )
  return { starred, toggle, label: starred ? t.favouriteRemove(name) : t.favouriteAdd(name) }
}

function GroupRow({ group }: { group: FoodGroup }) {
  const t = useText(words)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const total = sumTotals(group.foods.map(({ row }) => row))
  const single = group.foods.length === 1 ? group.foods[0]!.row : null
  const protein = t.protein(grams(total.protein, 1))
  return (
    <li className={open ? styles.open : ''}>
      <button type="button" className={styles.food} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Slices foods={group.foods.map(({ row }) => row)} size={44} />
        <span className={styles.name}>
          <b>{group.name}</b>
          <small>
            {single ? (single.grams === null ? t.noGrams : grams(single.grams, Number.isInteger(single.grams) ? 0 : 1)) : t.parts(group.foods.length)}
            , {protein}
          </small>
        </span>
        <span className={styles.value}>{kcal(group.calories)}</span>
        <DownIcon />
      </button>
      {open && (
        <div className={styles.detail}>
          {single ? (
            <SingleDetail row={single} onEdit={() => setEditing(true)} />
          ) : (
            <>
              <ul>
                {group.foods.map(({ row, name }) => (
                  <PartRow key={row.id} row={row} name={name} />
                ))}
              </ul>
              <div className={styles.actions}>
                <Button aria-label={t.editFood(group.name)} onClick={() => setEditing(true)}>
                  <EditIcon />
                  {t.edit}
                </Button>
                <Button onClick={() => remove(group.foods.map(({ row }) => row), t.deleted(group.name), t.undo)}>
                  <DeleteIcon />
                  {t.deleteDish}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
      {editing && <EditSheet group={group} onClose={() => setEditing(false)} />}
    </li>
  )
}

function SingleDetail({ row, onEdit }: { row: FoodLogRow; onEdit: () => void }) {
  const t = useText(words)
  const { starred, toggle, label } = useFavourite(row)
  return (
    <>
      <p className="num">
        {t.carbs} {grams(row.carbs, 1)}, {t.proteinName.toLowerCase()} {grams(row.protein, 1)}, {t.fat.toLowerCase()} {grams(row.fat, 1)}
      </p>
      <div className={`${styles.actions} ${styles.threeActions}`}>
        <Button aria-label={t.editFood(row.food_name)} onClick={onEdit}>
          <EditIcon />
          {t.edit}
        </Button>
        <Button aria-pressed={starred} aria-label={label} onClick={toggle}>
          {starred ? <StarFilledIcon /> : <StarIcon />}
          {t.favourite}
        </Button>
        <Button aria-label={t.deleteFood(row.food_name)} onClick={() => remove([row], t.deleted(row.food_name), t.undo)}>
          <DeleteIcon />
          {t.delete}
        </Button>
      </div>
    </>
  )
}

function PartRow({ row, name }: { row: FoodLogRow; name: string }) {
  const t = useText(words)
  const { starred, toggle, label } = useFavourite(row)
  return (
    <li>
      <span className={styles.name}>
        <b>{name}</b>
        <small>
          {row.grams === null ? t.noGrams : grams(row.grams)}, {kcal(row.calories)}, {t.protein(grams(row.protein, 1))}
        </small>
      </span>
      <IconButton label={label} aria-pressed={starred} onClick={toggle}>
        {starred ? <StarFilledIcon /> : <StarIcon />}
      </IconButton>
      <IconButton label={t.deleteFood(name)} onClick={() => remove([row], t.deleted(name), t.undo)}>
        <DeleteIcon />
      </IconButton>
    </li>
  )
}
