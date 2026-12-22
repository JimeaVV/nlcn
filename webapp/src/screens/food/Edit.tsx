import { useState } from 'react'
import { formatNumber, grams, inputNumber, parseDecimal } from '../../app/format'
import { database } from '../../app/store'
import { useText } from '../../app/text'
import { replaceFoods } from '../../data/diary'
import { dayOrder, type FoodGroup } from '../../data/meals'
import type { MealSlot } from '../../data/schema'
import { sumTotals } from '../../engine/macroSplit'
import { Button, Choice, IconButton } from '../../ui/controls'
import { MinusIcon, PlusIcon } from '../../ui/icons'
import { notify, Sheet } from '../../ui/overlays'
import { PartRow } from './Amount'
import styles from './food.module.css'
import { failed } from './log'
import { resized } from './portions'
import { names, words } from './text'

const total = (amounts: readonly number[]) => amounts.reduce((sum, amount) => sum + amount, 0)

/** Changes how much of a logged dish was eaten, or the meal it belongs to. */
export function EditSheet({ group, onClose }: { group: FoodGroup; onClose: () => void }) {
  const t = useText(words)
  const { mealsShort } = useText(names)
  const rows = group.foods.map(({ row }) => row)
  // Without the grams of every food the dish is counted in times of what was logged.
  const weighed = rows.every((row) => row.grams !== null)
  const start = rows.map((row) => (weighed ? row.grams! : (row.grams ?? 1)))
  const [amounts, setAmounts] = useState(start)
  const [text, setText] = useState(weighed ? inputNumber(Math.round(total(start) * 10) / 10) : '1')
  const [meal, setMeal] = useState<MealSlot>(group.meal)
  const [busy, setBusy] = useState(false)

  const typed = parseDecimal(text)
  const amount = typed !== null && typed > 0 ? typed : 0
  const changed = rows.flatMap((row, index) => (amounts[index]! > 0 ? [{ ...resized(row, amounts[index]!), meal }] : []))
  const sum = sumTotals(changed)
  const valid = amount > 0 && changed.length > 0 && total(amounts) <= 5000

  const setTotal = (next: string) => {
    setText(next)
    const value = parseDecimal(next)
    if (value === null || value <= 0) return
    // From the usual amounts when every part was set to zero.
    const from = total(amounts) > 0 ? amounts : start
    setAmounts(weighed ? from.map((part) => (part * value) / total(from)) : start.map((part) => part * value))
  }
  const step = (direction: 1 | -1) => {
    const by = weighed ? (amount + direction * 5 < 30 ? 5 : 10) : 0.5
    const steps = amount / by
    setTotal(inputNumber(Math.max(by, (direction > 0 ? Math.floor(steps + 1e-9) + 1 : Math.ceil(steps - 1e-9) - 1) * by)))
  }
  const setPart = (index: number, value: number) => {
    const next = amounts.map((part, i) => (i === index ? value : part))
    setAmounts(next)
    setText(inputNumber(Math.round(total(next) * 10) / 10))
  }
  const save = async () => {
    setBusy(true)
    const ids = rows.map((row) => row.id)
    try {
      const old = await replaceFoods(database(), ids, changed)
      const undo = () => void replaceFoods(database(), ids, old).catch(failed)
      notify(t.edited(group.name), { action: { label: t.undo, run: undo } })
      onClose()
    } catch (error) {
      failed(error)
      setBusy(false)
    }
  }

  return (
    <Sheet
      title={group.name}
      onClose={onClose}
      foot={
        <div className={styles.confirm}>
          <p aria-live="polite">
            <b>{formatNumber(sum.calories)}</b> kcal
          </p>
          <Button look="main" busy={busy} disabled={!valid} onClick={save}>
            {t.saveEdit}
          </Button>
        </div>
      }
    >
      <div className={styles.amount}>
        <div>
          <div className={styles.stepper}>
            <IconButton box label={t.less} disabled={amount <= (weighed ? 5 : 0.5)} onClick={() => step(-1)}>
              <MinusIcon />
            </IconButton>
            <input
              value={text}
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              aria-label={t.amount}
              aria-invalid={!valid}
              maxLength={7}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setTotal(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            />
            <IconButton box label={t.more} disabled={total(amounts) >= 5000} onClick={() => step(1)}>
              <PlusIcon />
            </IconButton>
          </div>
          <p className={styles.unit}>{weighed ? t.gram : t.times}</p>
        </div>
        {!valid && (
          <p className="field-error" role="alert">
            {t.amountError}
          </p>
        )}
        <Choice
          label={t.inMealTitle}
          showLabel
          value={meal}
          options={dayOrder.map((value) => ({ value, label: mealsShort[value] }))}
          onChange={setMeal}
        />
        {weighed && rows.length > 1 && (
          <section>
            <h3 className={styles.listTitle}>
              {t.partsTitle} <small className="num">{t.totalGrams(grams(total(amounts)))}</small>
            </h3>
            <ul>
              {group.foods.map(({ row, name }, index) => (
                <PartRow
                  key={row.id}
                  name={name}
                  value={amounts[index]!}
                  per100={(row.calories * 100) / row.grams!}
                  food={row}
                  onChange={(value) => setPart(index, value)}
                />
              ))}
            </ul>
            {amounts.includes(0) && <p className={styles.hint}>{t.partGone}</p>}
          </section>
        )}
      </div>
    </Sheet>
  )
}
