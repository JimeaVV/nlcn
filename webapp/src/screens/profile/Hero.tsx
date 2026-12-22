import { useState } from 'react'
import { formatNumber, grams, kcal, withUnit } from '../../app/format'
import { useText } from '../../app/text'
import { estimateMacroTargets } from '../../engine/macroSplit'
import type { NutritionTargets } from '../../engine/nutritionTargets'
import type { UserProfile } from '../../engine/profile'
import { Button } from '../../ui/controls'
import { InfoIcon } from '../../ui/icons'
import { Sheet } from '../../ui/overlays'
import { Core, type Layer, useTween } from './Core'
import type { Reading } from './form'
import styles from './profile.module.css'
import { words } from './text'

export interface Valid {
  profile: UserProfile
  targets: NutritionTargets
}

/** The number the page is about, worked out from what is typed right now. */
export function Hero({
  shown,
  reading,
  saved,
  dirty,
  height,
}: {
  /** The last typed profile that gave a target; kept, dimmed, while a field is being fixed. */
  shown: Valid | null
  reading: Reading
  /** The target in use; null before the first save. */
  saved: number | null
  dirty: boolean
  height: number
}) {
  const t = useText(words)
  const [how, setHow] = useState(false)
  const wrong = reading.targets === null
  const targets = shown?.targets
  const [value] = useTween([targets?.target_calories ?? 0])
  if (!targets) {
    return (
      <section className={styles.hero}>
        <h1 className={styles.heroTitle}>{t.target}</h1>
        <p className={styles.reason} role="status">
          {reading.targetIssue ? t.targetIssues[reading.targetIssue] : t.fix}
        </p>
      </section>
    )
  }
  const total = targets.target_calories
  const macros = estimateMacroTargets(total, targets.protein_target)
  const energy = { carbs: macros.carbs * 4, protein: macros.protein * 4, fat: macros.fat * 9 }
  // Protein set very high leaves less than 30% for fat to fill the frame.
  const over = energy.carbs + energy.protein + energy.fat - total
  if (over > 0) energy.fat -= over
  const burn = targets.tdee
  const gap = Math.round(total) - burn
  const layer = (name: Layer) => (
    <>
      <span className={styles.layerName}>{t[name]}</span>
      <b className={styles.layerGrams}>{grams(macros[name])}</b>
      <span className={styles.layerShare}>{withUnit(formatNumber((macros[name] * (name === 'fat' ? 9 : 4) * 100) / total), '%').replace('\u00a0', '')}</span>
    </>
  )
  return (
    <section className={styles.hero} aria-live="off">
      <h1 className={styles.heroTitle}>{t.target}</h1>
      <p className={`${styles.number} ${wrong ? styles.stale : ''}`}>
        <strong>{formatNumber(value!)}</strong>
        <span>kcal{targets.calorie_source === 'manual' && <em>{t.manual}</em>}</span>
      </p>
      {wrong ? (
        <p className={styles.reason} role="status">
          {reading.targetIssue ? t.targetIssues[reading.targetIssue] : t.fix}
        </p>
      ) : (
        <p className={styles.compare}>
          {saved === null
            ? t.sampleLead
            : dirty && Math.round(saved) !== Math.round(total)
              ? t.was(kcal(saved))
              : gap === 0
                ? sentence(t.equal)
                : sentence(gap < 0 ? t.below(kcal(-gap)) : t.above(kcal(gap)))}
        </p>
      )}
      <Core
        energy={energy}
        burn={burn}
        height={height}
        dim={wrong}
        label={t.layers(grams(macros.carbs), grams(macros.protein), grams(macros.fat), kcal(burn))}
        layer={layer}
        burnLabel={
          <span className={styles.burnLabel}>
            {t.burn} {kcal(burn)}
          </span>
        }
      />
      <Button look="text" className={styles.how} onClick={() => setHow(true)}>
        <InfoIcon />
        {t.how}
      </Button>
      {how && <How valid={shown!} onClose={() => setHow(false)} />}
    </section>
  )
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function How({ valid: { profile, targets }, onClose }: { valid: Valid; onClose: () => void }) {
  const t = useText(words)
  const n = (value: number, decimals = 0) => formatNumber(value, decimals)
  const plain = (value: number) => formatNumber(value, Number.isInteger(value) ? 0 : Number.isInteger(value * 10) ? 1 : 2)
  const male = profile.gender === 'male'
  const factor = { lose: 0.9, maintain: 1, gain: 1.1 }[profile.goal]
  const macros = estimateMacroTargets(targets.target_calories, targets.protein_target)
  const byHand = targets.calorie_source === 'manual'
  const steps: [title: string, why: string, sum: string, result: string][] = [
    [
      t.stepRest,
      t.stepRestWhy(male),
      `10 × ${plain(profile.weight)} + ${n(6.25, 2)} × ${plain(profile.height)} − 5 × ${profile.age} ${male ? '+ 5' : '− 161'}`,
      kcal(targets.bmr),
    ],
    [t.stepMove, t.stepMoveWhy, `${n(targets.bmr)} × ${formatFactor(profile.activityLevel)}`, kcal(targets.tdee)],
    byHand
      ? [t.stepManual, t.stepManualWhy, t.formula(kcal(targets.estimated_calories)), kcal(targets.target_calories)]
      : [t.stepGoal, t.stepGoalWhy[profile.goal], `${n(targets.tdee)} × ${n(factor, 1)}`, kcal(targets.target_calories)],
    targets.protein_source === 'manual'
      ? [t.protein, t.stepManualWhy, t.formula(grams(targets.estimated_protein)), grams(targets.protein_target)]
      : [t.protein, t.stepProteinWhy, `${plain(profile.weight)} × ${n(1.8, 1)}`, grams(targets.protein_target)],
    [t.fat, t.stepFatWhy, `${n(targets.target_calories)} × 30% ÷ 9`, grams(macros.fat)],
    [t.carbs, t.stepCarbsWhy, `(${n(targets.target_calories)} − ${n(macros.protein * 4)} − ${n(macros.fat * 9)}) ÷ 4`, grams(macros.carbs)],
  ]
  return (
    <Sheet title={t.how} onClose={onClose}>
      <p className="dim">{t.howLead}</p>
      <ol className={styles.steps}>
        {steps.map(([title, why, sum, result]) => (
          <li key={title}>
            <h3>{title}</h3>
            <b>{result}</b>
            <p className="num">{sum}</p>
            <p>{why}</p>
          </li>
        ))}
      </ol>
      <p className={styles.small}>{t.disclaimer}</p>
    </Sheet>
  )
}

/** 1,2 / 1,375 / 1,55: as many decimals as the factor has. */
export const formatFactor = (value: number) => formatNumber(value, String(value).split('.')[1]?.length ?? 0)
