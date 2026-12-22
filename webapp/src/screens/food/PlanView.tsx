import type { CSSProperties } from 'react'
import { formatNumber, formatSigned, grams, kcal, withUnit } from '../../app/format'
import { useText } from '../../app/text'
import { SliceFill, Slices } from '../../slices'
import { deviation, meetsTargets, type PlanFood, type PlanView } from './plan'
import styles from './plan.module.css'
import { names, words } from './text'

const slice = (food: PlanFood) => ({
  food_name: food.name,
  calories: food.calories ?? 0,
  protein: food.protein ?? 0,
  carbs: food.carbs,
  fat: food.fat,
})

/** One day of meals beside its targets; used for a fresh plan and a saved one. */
export function PlanDay({ plan }: { plan: PlanView }) {
  const t = useText(words)
  const { planMeals } = useText(names)
  const ok = meetsTargets(plan)
  const { total, target } = plan
  const top = Math.max(total.calories, target.calories) * 1.06
  return (
    <>
      <section className={styles.result}>
        <div className={styles.column} aria-hidden="true" style={{ '--target': target.calories / top } as CSSProperties}>
          <span style={{ height: `${(total.calories / top) * 100}%` }}>
            <SliceFill foods={plan.meals.flatMap((meal) => meal.foods.map(slice))} />
          </span>
          <i />
        </div>
        <div>
          <p className={ok ? styles.within : styles.outside}>{ok ? t.within : t.outside}</p>
          <Compared value={total.calories} target={target.calories} unit="kcal" name="" />
          <Compared value={total.protein} target={target.protein} unit="g" name={t.ofProtein} />
          <p className="dim num">
            {t.carbs} {grams(total.carbs)}, {t.fat.toLowerCase()} {grams(total.fat)}
          </p>
        </div>
      </section>
      {plan.meals.map((meal) => (
        <section key={meal.name} className={styles.meal}>
          <header>
            <h3>{planMeals[meal.name]}</h3>
            <span className="num">{kcal(meal.calories)}</span>
          </header>
          <ul>
            {meal.foods.map((food, index) => (
              <li key={index}>
                <Slices foods={[slice(food)]} size={40} />
                <span>
                  <b>{food.label.replace(/^0,5 /, 'Nửa ')}</b>
                  {food.detail && <small>{food.detail}</small>}
                </span>
                {food.calories !== null && <span className={styles.value}>{formatNumber(food.calories)}</span>}
              </li>
            ))}
          </ul>
          <p className="dim num">
            {t.proteinName} {grams(meal.protein, 1)}, {t.carbs.toLowerCase()} {grams(meal.carbs, 1)}, {t.fat.toLowerCase()} {grams(meal.fat, 1)}
          </p>
        </section>
      ))}
      <p className={styles.note}>
        {t.planNote} {t.tolerance} {t.rates(kcal(plan.bmr), kcal(plan.tdee))}.
      </p>
    </>
  )
}

function Compared({ value, target, unit, name }: { value: number; target: number; unit: string; name: string }) {
  const t = useText(words)
  const digits = unit === 'g' ? 1 : 0
  return (
    <p className={styles.compared}>
      <b>{formatNumber(value, digits)}</b> {unit} {name}
      <small>
        {Math.abs(value - target) * 10 ** digits < 0.5
          ? t.onTarget(withUnit(formatNumber(target, digits), unit))
          : Math.abs(deviation(value, target)) < 0.5
            ? t.nearTarget(withUnit(formatNumber(target, digits), unit))
            : t.compare(
              withUnit(formatNumber(target, digits), unit),
              withUnit(formatSigned(value - target, digits), unit),
              formatSigned(deviation(value, target), 1),
            )}
      </small>
    </p>
  )
}
