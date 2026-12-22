import { type ReactNode, useId, useState } from 'react'
import { formatMeasurement, formatNumber, grams, kcal, withUnit } from '../../app/format'
import { useText } from '../../app/text'
import { goalCalorieFactor, type NutritionTargets } from '../../engine/nutritionTargets'
import { activityFactors, nutritionGoals } from '../../engine/profile'
import { Choice, Switch } from '../../ui/controls'
import { type Draft, estimateOf, type Form, type NumberKey, readForm, readNumber } from './form'
import { formatFactor } from './Hero'
import styles from './profile.module.css'
import { words } from './text'

export function BodyForm({
  form,
  savedWeight,
  targets,
  showErrors,
  onChange,
}: {
  form: Form
  /** Null before the first save. */
  savedWeight: number | null
  targets: NutritionTargets | null
  /** After a try to save: every wrong field, not only the ones left. */
  showErrors: boolean
  onChange: (change: Draft) => void
}) {
  const t = useText(words)
  const estimate = estimateOf(form)
  const weight = readNumber('weight', form.weight)
  const number = (key: NumberKey, label: string, unit: string, note?: ReactNode) => {
    const result = readNumber(key, form[key])
    const texts = t.issues[key]
    return (
      <NumberRow
        id={`profile-${key}`}
        label={label}
        unit={unit}
        whole={key === 'age' || key === 'calories'}
        value={form[key]}
        error={'issue' in result ? (texts[result.issue] ?? texts.range) : null}
        showError={showErrors}
        note={note}
        onChange={(value) => onChange({ [key]: value })}
      />
    )
  }
  const move = (factor: number) => readForm({ ...form, activityLevel: factor, customCalories: false, customProtein: false }).targets?.tdee
  const eat = (goal: Form['goal']) => readForm({ ...form, goal, customCalories: false, customProtein: false }).targets?.target_calories
  const daily = targets ? targets.tdee * Math.abs(goalCalorieFactor[form.goal] - 1) : 0

  return (
    <>
      <section className="band" aria-label={t.body}>
        <h2 className="band-title">{t.body}</h2>
        {number('age', t.age, t.years)}
        {number('height', t.height, 'cm')}
        {number(
          'weight',
          t.bodyWeight,
          'kg',
          savedWeight !== null && 'value' in weight && Math.abs(weight.value - savedWeight) >= 0.005
            ? t.weighsToday(withUnit(formatMeasurement(weight.value), 'kg'))
            : undefined,
        )}
        <div className={styles.gender}>
          <span>{t.gender}</span>
          <Choice
            label={t.gender}
            value={form.gender}
            options={[
              { value: 'male', label: t.male },
              { value: 'female', label: t.female },
            ]}
            onChange={(gender) => onChange({ gender })}
          />
        </div>
      </section>

      <section className="band">
        <h2 className="band-title" id="profile-activity">
          {t.activity}
        </h2>
        <p className={styles.lead}>{t.activityNote}</p>
        <div className={styles.levels} role="radiogroup" aria-labelledby="profile-activity">
          {activityFactors.map((factor, index) => {
            const burned = move(factor)
            return (
              <label key={factor}>
                <input type="radio" name="activity" className="sr" checked={form.activityLevel === factor} onChange={() => onChange({ activityLevel: factor })} />
                <i aria-hidden="true" />
                <span>
                  <b>{t.activities[index]![0]}</b>
                  <small>{t.activities[index]![1]}</small>
                </span>
                <span className={styles.levelNumber}>
                  <b>{burned ? formatNumber(burned) : '–'}</b>
                  <small>×{formatFactor(factor)}</small>
                </span>
              </label>
            )
          })}
        </div>
      </section>

      <section className="band">
        <h2 className="band-title" id="profile-goal">
          {t.goal}
        </h2>
        <div className={styles.goals} role="radiogroup" aria-labelledby="profile-goal">
          {nutritionGoals.map((goal) => {
            const value = eat(goal)
            return (
              <label key={goal}>
                <input type="radio" name="goal" className="sr" checked={form.goal === goal} onChange={() => onChange({ goal })} />
                <span>{t.goals[goal]}</span>
                <b>{value ? formatNumber(value) : '–'}</b>
                <small>kcal</small>
              </label>
            )
          })}
        </div>
        <p className={styles.lead}>
          {form.customCalories ? t.goalManual : t.goalWhy[form.goal](kcal(daily), withUnit(formatNumber((daily * 7) / 7700, 1), 'kg'))}
        </p>
      </section>

      <section className="band">
        <h2 className="band-title">{t.own}</h2>
        <p className={styles.lead}>{t.ownNote}</p>
        <Switch
          label={t.ownCalories}
          checked={form.customCalories}
          onChange={(customCalories) => onChange({ customCalories, calories: customCalories && estimate ? String(estimate.calories) : '' })}
        />
        {form.customCalories && number('calories', t.target, 'kcal', estimate && t.formula(kcal(estimate.calories)))}
        <Switch
          label={t.ownProtein}
          checked={form.customProtein}
          onChange={(customProtein) => onChange({ customProtein, protein: customProtein && estimate ? String(estimate.protein) : '' })}
        />
        {form.customProtein && number('protein', t.protein, 'g', estimate && t.formula(grams(estimate.protein)))}
      </section>
    </>
  )
}

/** A line of the data sheet: name on the left, the number large on the right, all of it tappable. */
function NumberRow({
  id,
  label,
  unit,
  whole,
  value,
  error,
  showError,
  note,
  onChange,
}: {
  id: string
  label: string
  unit: string
  whole: boolean
  value: string
  error: string | null
  showError: boolean
  note: ReactNode
  onChange: (value: string) => void
}) {
  const noteId = useId()
  // Not while the first digits are being typed, only once the field is left.
  const [left, setLeft] = useState(false)
  const bad = error !== null && (left || showError)
  return (
    <div className={`${styles.row} ${bad ? styles.bad : ''}`}>
      <label htmlFor={id}>
        <span>{label}</span>
        <input
          id={id}
          inputMode={whole ? 'numeric' : 'decimal'}
          enterKeyHint="done"
          autoComplete="off"
          value={value}
          aria-invalid={bad || undefined}
          aria-describedby={bad || note ? noteId : undefined}
          onChange={(event) => onChange(event.target.value)}
          onFocus={(event) => {
            setLeft(false)
            event.target.select()
          }}
          onBlur={() => setLeft(true)}
        />
        <span className={styles.unit}>{unit}</span>
      </label>
      {bad ? (
        <p id={noteId} className="field-error" role="alert">
          {error}
        </p>
      ) : (
        note && (
          <p id={noteId} className="field-note">
            {note}
          </p>
        )
      )}
    </div>
  )
}
