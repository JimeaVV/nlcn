import { type CSSProperties, useMemo, useState } from 'react'
import { formatNumber, formatSigned, kcal, withUnit } from '../../app/format'
import { useText } from '../../app/text'
import { dailyTotals, weighIns } from '../../data/diary'
import type { AllRows } from '../../data/schema'
import { adaptiveTdeeRules as rules, estimateAdaptiveTdee } from '../../engine/adaptiveTdee'
import { addDays, type DayKey } from '../../engine/days'
import { goalCalorieFactor, type NutritionTargets } from '../../engine/nutritionTargets'
import { Button } from '../../ui/controls'
import { Explain } from '../../ui/overlays'
import { targetFrom } from './form'
import styles from './profile.module.css'
import { words } from './text'

const declinedKey = 'macrorunner.measured_declined'
/** Asked again once the measurement has moved this far (kcal). */
const newEnough = 75

function readDeclined(): number | null {
  try {
    const value = Number(localStorage.getItem(declinedKey) ?? NaN)
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

/** What the person burns, measured from the diary and the weigh-ins, offered as a target. */
export function Measured({
  rows,
  today,
  targets,
  pending,
  onAccept,
}: {
  rows: Readonly<AllRows>
  today: DayKey
  targets: NutritionTargets
  /** The form has unsaved edits. */
  pending: boolean
  onAccept: (calories: number) => void
}) {
  const t = useText(words)
  const [declined, setDeclined] = useState(readDeclined)
  const result = useMemo(() => {
    const totals = dailyTotals(rows, addDays(today, 1 - rules.windowDays), today)
    return estimateAdaptiveTdee({
      dailyCalories: new Map([...totals].map(([day, total]) => [day, total.calories])),
      weights: weighIns(rows),
      formulaTdee: targets.tdee,
      today,
    })
  }, [rows, today, targets.tdee])
  const title = (
    <h2 className="band-title">
      {t.measured}
      <Explain title={t.measured}>
        {t.measuredInfo.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Explain>
    </h2>
  )

  if (result.tdee === null) {
    const needs = [
      [t.loggedDays, result.loggedDays, rules.minLoggedDays],
      [t.weighIns, result.weighIns, rules.minWeighIns],
      [t.span, result.weighInSpanDays, rules.minWeighInSpanDays],
    ] as const
    return (
      <section className="band">
        {title}
        <p className="dim">{t.measuredWait}</p>
        <ul className={styles.needs}>
          {needs.map(([label, have, need]) => (
            <li key={label} data-done={have >= need || undefined}>
              <span>{label}</span>
              <b>{t.outOf(formatNumber(Math.min(have, need)), formatNumber(need))}</b>
              <i style={{ '--share': Math.min(1, have / need) } as CSSProperties} />
            </li>
          ))}
        </ul>
      </section>
    )
  }

  const suggestion = targetFrom(result.tdee, goalCalorieFactor[targets.goal])
  const inUse = Math.round(targets.target_calories) === suggestion
  const asked = declined !== null && Math.abs(declined - suggestion) < newEnough
  const decline = () => {
    setDeclined(suggestion)
    try {
      localStorage.setItem(declinedKey, String(suggestion))
    } catch {
      // Asked again after a reload.
    }
  }
  return (
    <section className="band">
      {title}
      <p className={styles.measured}>
        <strong className="big">{formatNumber(result.tdee)}</strong>
        <span className="dim">{t.perDay}</span>
      </p>
      <p>
        {t.measuredFrom(
          result.loggedDays,
          kcal(result.averageIntake),
          result.weighIns,
          withUnit(formatSigned(result.weeklyChangeKg, 2), 'kg'),
        )}{' '}
        {t.formulaSays(kcal(targets.tdee))}
      </p>
      {!result.plausible ? (
        <p className={styles.aside}>{t.unsure}</p>
      ) : inUse ? (
        <p className={styles.aside}>{pending ? t.accepted(kcal(suggestion)) : t.inUse}</p>
      ) : asked ? (
        <Button className={styles.offerAgain} onClick={() => onAccept(suggestion)}>
          {t.accept}: {kcal(suggestion)}
        </Button>
      ) : (
        <div className={styles.offer}>
          <h3>{t.offer(kcal(suggestion))}</h3>
          <p>{t.offerWhy[targets.goal]}</p>
          <Button onClick={decline}>{t.decline}</Button>
          <Button look="main" onClick={() => onAccept(suggestion)}>
            {t.accept}
          </Button>
        </div>
      )}
    </section>
  )
}
