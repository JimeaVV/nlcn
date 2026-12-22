import type { CSSProperties } from 'react'
import type { FoodValues } from '../../data/schema'
import { tileOfFood, tileUrl } from '../../slices'
import styles from './scan.module.css'

/** One cut-out piece of a dish, as thick as its share of the kcal. [from] is where it was before the dish came apart. */
export function Block({ food, height, from = 0, order = 0 }: { food: FoodValues; height: number; from?: number; order?: number }) {
  const tile = `url(${tileUrl(tileOfFood(food.food_name, food))})`
  return (
    <span
      className={styles.block}
      style={{ '--tile': tile, '--high': `${height}px`, '--from': `${from}px`, '--order': order } as CSSProperties}
      aria-hidden="true"
    >
      <i />
      <i />
      <i />
    </span>
  )
}
