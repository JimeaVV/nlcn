import { type CSSProperties, useMemo, useRef, useState } from 'react'
import { loadVnFood, useLoaded } from '../../app/foodData'
import { formatNumber, grams, inputNumber, kcal, parseDecimal } from '../../app/format'
import { useLanguage } from '../../app/preferences'
import { useRows } from '../../app/store'
import { useText } from '../../app/text'
import type { FoodValues, MealSlot } from '../../data/schema'
import type { DayKey } from '../../engine/days'
import { sumTotals } from '../../engine/macroSplit'
import { nameOf, type VnFoodData } from '../../engine/vnFood'
import type { FoodEntry } from '../../food'
import { Slices } from '../../slices'
import { Button, IconButton, Loading } from '../../ui/controls'
import { MinusIcon, PlusIcon } from '../../ui/icons'
import { Sheet } from '../../ui/overlays'
import { useDay } from './day'
import styles from './food.module.css'
import { countsOf, dishParts, dishRows, foodRow, logName } from './portions'
import { names, servingName, words } from './text'

interface Props {
  entry: FoodEntry
  day: DayKey
  meal: MealSlot
  onLog: (foods: FoodValues[], name: string) => Promise<unknown>
  onClose: () => void
}

/** How much of one food, with its numbers changing along. */
export function AmountSheet(props: Props) {
  const t = useText(words)
  const language = useLanguage()
  const vn = useLoaded(loadVnFood)
  // Without the dish table a dish can still be logged as one food.
  if (vn.state === 'loading' && props.entry.dish !== null) {
    return (
      <Sheet title={nameOf(props.entry, language)} onClose={props.onClose}>
        <Loading label={t.loading} />
      </Sheet>
    )
  }
  return <Amount {...props} vn={vn.state === 'ready' ? vn.value : null} />
}

/** Servings people split; the others are counted in whole pieces. */
const splits = new Set(['phần', 'tô', 'chén', 'ly', 'ly 240 ml', 'dĩa', 'ổ', 'hộp', 'thố', 'lon', 'chai', 'gói', 'trái', 'quả'])

function Amount({ entry, day, meal, vn, onLog, onClose }: Props & { vn: VnFoodData | null }) {
  const t = useText(words)
  const { inMeal } = useText(names)
  const language = useLanguage()
  const rows = useRows()
  const now = useDay(day)
  const name = nameOf(entry, language)
  const top = useRef<HTMLDivElement>(null)

  const [servings] = useState(() => countsOf(entry))
  const [parts, setParts] = useState(() => vn && dishParts(entry, vn))
  const [unit, setUnit] = useState<number | 'g'>(0)
  const [text, setText] = useState('1')
  const [busy, setBusy] = useState(false)

  const typed = parseDecimal(text)
  const amount = typed !== null && typed > 0 ? typed : 0
  const usual = parts ? parts.reduce((sum, part) => sum + part.grams, 0) : null
  const servingGrams = (index: number) => (usual !== null && index === 0 ? usual : servings[index]!.grams)
  const total = unit === 'g' ? amount : amount * servingGrams(unit)
  /** Of one usual serving of a dish. */
  const scale = usual ? total / usual : 0
  const valid = total > 0 && total <= 5000

  const foods = useMemo(
    () =>
      parts
        ? dishRows(entry, parts.map((part) => ({ ...part, grams: part.grams * scale })), language)
        : [foodRow(entry, total, language)],
    [parts, scale, total, entry, language],
  )
  const sum = sumTotals(foods)
  const last = useMemo(() => {
    if (entry.dish !== null) return null
    const found = rows.food_log.findLast((row) => row.food_name === logName(name))
    return found?.grams ?? null
  }, [rows.food_log, entry, name])

  const change = (direction: 1 | -1) => {
    const step = unit === 'g' ? (total + direction * 5 < 30 ? 5 : 10) : splits.has(servings[unit]!.name) ? 0.5 : 1
    const steps = amount / step
    const next = direction > 0 ? Math.floor(steps + 1e-9) + 1 : Math.ceil(steps - 1e-9) - 1
    setText(inputNumber(Math.max(step === 1 ? 0.5 : step, next * step)))
  }
  const setPart = (index: number, value: number) => {
    if (!parts) return
    const by = scale || 1
    const next = parts.map((part, i) => (i === index ? { ...part, grams: value / by } : part))
    setParts(next)
    if (unit === 'g') setText(inputNumber(next.reduce((all, part) => all + part.grams * by, 0)))
  }
  const log = async () => {
    setBusy(true)
    await onLog(foods, name)
    setBusy(false)
  }

  const left = now.target === null ? null : now.target - now.eaten.calories - sum.calories
  return (
    <Sheet
      title={name}
      onClose={onClose}
      foot={
        <div className={styles.confirm}>
          <p aria-live="polite">
            <b>{valid ? formatNumber(sum.calories) : '–'}</b> kcal
          </p>
          <Button look="main" busy={busy} disabled={!valid} onClick={log}>
            {t.addTo(inMeal[meal])}
          </Button>
        </div>
      }
    >
      <div ref={top} className={styles.amount}>
        <div className={styles.stepper}>
          <IconButton box label={t.less} disabled={amount <= (unit === 'g' ? 5 : 0.5)} onClick={() => change(-1)}>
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
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
          <IconButton box label={t.more} disabled={total >= 5000} onClick={() => change(1)}>
            <PlusIcon />
          </IconButton>
        </div>
        <div className={styles.chips} role="radiogroup" aria-label={t.unit}>
          {servings.map((serving, index) => (
            <button
              key={serving.name}
              type="button"
              role="radio"
              aria-checked={unit === index}
              onClick={() => {
                setUnit(index)
                setText('1')
              }}
            >
              {servingName(serving.name, language)} <small>({grams(servingGrams(index))})</small>
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={unit === 'g'}
            onClick={() => {
              setUnit('g')
              setText(inputNumber(Math.round(total) || 100))
            }}
          >
            {t.gram}
          </button>
          {last !== null && Math.abs(last - total) > 0.5 && (
            <button
              type="button"
              className={styles.last}
              onClick={() => {
                setUnit('g')
                setText(inputNumber(last))
              }}
            >
              {t.lastTime(grams(last))}
            </button>
          )}
        </div>
        {!valid && (
          <p className="field-error" role="alert">
            {t.amountError}
            {unit !== 'g' && amount > 0 && ` ${t.amountGrams}`}
          </p>
        )}

        <dl className={styles.macros}>
          {(['carbs', 'protein', 'fat'] as const).map((key) => (
            <div key={key} style={{ '--colour': `var(--${key})` } as CSSProperties}>
              <dt>{key === 'carbs' ? t.carbs : key === 'protein' ? t.proteinName : t.fat}</dt>
              <dd>{valid ? grams(sum[key], sum[key] < 100 ? 1 : 0) : '–'}</dd>
            </div>
          ))}
        </dl>
        {valid && left !== null && now.target !== null && (
          <div className={styles.after}>
            <i
              className={left < 0 ? styles.overBar : ''}
              style={
                {
                  '--eaten': now.eaten.calories / Math.max(now.target, now.target - left),
                  '--with': (now.target - left) / Math.max(now.target, now.target - left),
                  '--mark': now.target / Math.max(now.target, now.target - left),
                } as CSSProperties
              }
            />
            <p className={left < 0 ? styles.over : ''}>{left < 0 ? t.overAfter(kcal(-left)) : t.leftAfter(kcal(left))}</p>
          </div>
        )}

        {parts && (
          <section>
            <h3 className={styles.listTitle}>
              {t.partsTitle} {valid && <small className="num">{t.totalGrams(grams(total))}</small>}
            </h3>
            <ul>
              {parts.map((part, index) => (
                <PartRow
                  key={part.component.code}
                  name={nameOf(part.component, language)}
                  value={valid ? part.grams * scale : part.grams}
                  per100={part.component.kcal}
                  food={{ ...foodRow(entry, 1, language), food_name: part.component.nameVi, calories: 1 }}
                  onChange={(value) => setPart(index, value)}
                />
              ))}
            </ul>
          </section>
        )}
        <p className={styles.hint}>
          {parts ? t.dishEstimate : entry.basis === 'recipe' ? t.recipeEstimate : t.measured}
          {!parts && ` ${t.per100(kcal(entry.kcal))}.`}
        </p>
      </div>
    </Sheet>
  )
}

export function PartRow({
  name,
  value,
  per100,
  food,
  onChange,
}: {
  name: string
  value: number
  per100: number
  food: FoodValues
  onChange: (grams: number) => void
}) {
  const t = useText(words)
  const [typing, setTyping] = useState<string | null>(null)
  return (
    <li className={`${styles.part} ${value > 0 ? '' : styles.off}`}>
      <Slices foods={[food]} size={32} />
      <span>{name}</span>
      <label className="field-box">
        <input
          value={typing ?? inputNumber(Math.round(value))}
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          aria-label={t.partGrams(name)}
          maxLength={6}
          onFocus={(event) => {
            setTyping(event.target.value)
            const field = event.target
            requestAnimationFrame(() => field.select())
          }}
          onBlur={() => setTyping(null)}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          onChange={(event) => {
            setTyping(event.target.value)
            const next = event.target.value.trim() === '' ? 0 : parseDecimal(event.target.value)
            if (next !== null && next >= 0 && next <= 5000) onChange(next)
          }}
        />
        <span className="field-unit">g</span>
      </label>
      <span className="num">{formatNumber((value * per100) / 100)}</span>
    </li>
  )
}
