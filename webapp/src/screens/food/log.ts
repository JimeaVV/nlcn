import { textNow } from '../../app/text'
import { currentLanguage } from '../../app/preferences'
import { database, keepStorage } from '../../app/store'
import { addFoods, deleteFoods } from '../../data/diary'
import type { FoodLogSource, FoodValues, MealSlot } from '../../data/schema'
import type { DayKey } from '../../engine/days'
import { notify } from '../../ui/overlays'
import { words } from './text'

export interface ToLog {
  meal: MealSlot
  food: FoodValues
}

/** Writes foods to a day and offers to take them back. The new ids, or null when nothing was written. */
export async function logFoods(day: DayKey, foods: readonly ToLog[], message: string, source: FoodLogSource = 'manual'): Promise<number[] | null> {
  try {
    const ids = await addFoods(
      database(),
      foods.map(({ meal, food }) => ({ ...food, logged_date: day, meal, source, confidence: null })),
    )
    keepStorage()
    const undo = () => void deleteFoods(database(), ids).catch(failed)
    notify(message, { action: { label: textNow(words).undo, run: undo } })
    return ids
  } catch (error) {
    failed(error)
    return null
  }
}

export function failed(error: unknown) {
  console.error(error)
  notify(words[currentLanguage()].saveFailed, { bad: true })
}
