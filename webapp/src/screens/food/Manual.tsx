import { useRef, useState } from 'react'
import { formatNumber, kcal, parseDecimal } from '../../app/format'
import { useText } from '../../app/text'
import type { FoodValues, MealSlot } from '../../data/schema'
import { Button, NumberField, TextField } from '../../ui/controls'
import { Sheet } from '../../ui/overlays'
import styles from './food.module.css'
import { macroEnergy } from './portions'
import { names, words } from './text'

const within = (value: number | null, max: number) => value !== null && value >= 0 && value <= max

export interface Typed {
  name: string
  calories: string
  grams: string
  carbs: string
  protein: string
  fat: string
}

/** What was typed as a food, and which fields are wrong. */
export function readTyped(typed: Typed) {
  const name = typed.name.trim()
  const number = (text: string, blank: number | null) => (text.trim() === '' ? blank : parseDecimal(text))
  const [calories, grams] = [parseDecimal(typed.calories), number(typed.grams, null)]
  const macros = { carbs: number(typed.carbs, 0), protein: number(typed.protein, 0), fat: number(typed.fat, 0) }
  const wrong = {
    name: name === '' || [...name].length > 200,
    calories: !within(calories, 10_000),
    grams: typed.grams.trim() !== '' && !(grams !== null && grams > 0 && grams <= 5000),
    carbs: !within(macros.carbs, 1000),
    protein: !within(macros.protein, 1000),
    fat: !within(macros.fat, 1000),
  }
  const food: FoodValues | null = Object.values(wrong).some(Boolean)
    ? null
    : { food_name: name, grams, calories: calories!, carbs: macros.carbs!, protein: macros.protein!, fat: macros.fat! }
  return { food, wrong }
}

/** A food that is not in the list, with the numbers of its package or menu. */
export function ManualSheet({
  name,
  meal,
  action,
  onLog,
  onClose,
}: {
  name: string
  meal: MealSlot
  /** The button, when it does something else than logging to the meal. */
  action?: string
  onLog: (foods: FoodValues[], name: string) => Promise<unknown>
  onClose: () => void
}) {
  const t = useText(words)
  const { inMeal } = useText(names)
  const [typed, setTyped] = useState<Typed>({ name, calories: '', grams: '', carbs: '', protein: '', fat: '' })
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const { food, wrong } = readTyped(typed)
  const field = (key: keyof Typed, error: string) => ({
    value: typed[key],
    onChange: (value: string) => setTyped((old) => ({ ...old, [key]: value })),
    error: wrong[key] && (tried || (typed[key].trim() !== '' && key !== 'name')) ? error : null,
  })
  const energy = food && macroEnergy(food)
  const differs = energy !== null && energy > 0 && Math.abs(energy - food!.calories) > Math.max(40, 0.25 * food!.calories)

  const save = async () => {
    setTried(true)
    if (!food) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus())
      return
    }
    setBusy(true)
    await onLog([food], food.food_name)
    setBusy(false)
  }
  return (
    <Sheet
      title={t.manualTitle}
      onClose={onClose}
      foot={
        <div className={styles.confirm}>
          <p>
            <b>{wrong.calories ? '–' : formatNumber(parseDecimal(typed.calories)!)}</b> kcal
          </p>
          <Button look="main" busy={busy} onClick={save}>
            {action ?? t.addTo(inMeal[meal])}
          </Button>
        </div>
      }
    >
      <form
        ref={form}
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <TextField label={t.name} enterKeyHint="next" maxLength={200} {...field('name', t.nameError)} />
        <div className={styles.two}>
          <NumberField label={t.calories} unit="kcal" {...field('calories', t.caloriesError)} />
          <NumberField label={t.grams} unit="g" placeholder={t.optional} {...field('grams', t.gramsError)} />
        </div>
        <div className={styles.three}>
          <NumberField label={t.carbs} unit="g" {...field('carbs', t.macroError)} />
          <NumberField label={t.proteinName} unit="g" {...field('protein', t.macroError)} />
          <NumberField label={t.fat} unit="g" {...field('fat', t.macroError)} />
        </div>
        <p className="field-note">{differs ? t.energyDiffers(kcal(energy)) : t.macroNote}</p>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
