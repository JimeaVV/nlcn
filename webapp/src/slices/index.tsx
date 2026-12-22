import type { CSSProperties } from 'react'
import type { FoodValues } from '../data/schema'
import styles from './Slices.module.css'
import { tileOfFood, tileUrl } from './tiles'

export { type Tile, tileOfCode, tileOfFood, tileUrl } from './tiles'

type Food = Pick<FoodValues, 'food_name' | 'calories' | 'protein' | 'carbs' | 'fat'> & { grams?: number | null }

/** Slices that fill the box around them, first food at the bottom, each as thick as its share of the kcal. */
export function SliceFill({ foods }: { foods: readonly Food[] }) {
  return foods.map((food, index) => (
    <i
      key={index}
      className={styles.slice}
      style={{ flexGrow: Math.max(food.calories, 0.01), backgroundImage: `url(${tileUrl(tileOfFood(food.food_name, food))})` }}
    />
  ))
}

/** The small stack of slices for a dish or a day: thickness by kcal. The text next to it says what it is. */
export function Slices({ foods, size = 44 }: { foods: readonly Food[]; size?: number }) {
  return (
    <span className={styles.stack} style={{ '--size': `${size}px` } as CSSProperties} aria-hidden="true">
      <SliceFill foods={foods} />
    </span>
  )
}
