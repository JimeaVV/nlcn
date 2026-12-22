import { useMemo, useState } from 'react'
import { formatTimestamp, grams, kcal } from '../../app/format'
import { navigate } from '../../app/nav'
import { database, useRows } from '../../app/store'
import { useText } from '../../app/text'
import { deleteHistory } from '../../data/diary'
import type { MealPlanRow } from '../../data/schema'
import { SliceFill } from '../../slices'
import { Button, IconButton, Note } from '../../ui/controls'
import { DeleteIcon, NextIcon } from '../../ui/icons'
import { ConfirmDialog, Sheet } from '../../ui/overlays'
import { LogPlan } from './MealPlan'
import { type PlanView, readSavedPlan } from './plan'
import { PlanDay } from './PlanView'
import styles from './plan.module.css'
import { words } from './text'

export function Saved() {
  const t = useText(words)
  const { meal_plan_history } = useRows()
  const plans = useMemo(
    () =>
      meal_plan_history
        .toSorted((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id))
        .map((row) => ({ row, plan: readSavedPlan(row.plan_json) })),
    [meal_plan_history],
  )
  const [open, setOpen] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<number | null>(null)
  const shown = plans.find(({ row }) => row.id === open)

  if (plans.length === 0) {
    return (
      <div className={styles.empty}>
        <h1 className="page-title">{t.noSaved}</h1>
        <p className="page-lead">{t.noSavedBody}</p>
        <Button look="main" onClick={() => navigate('mealPlan')}>
          {t.toPlanner}
        </Button>
      </div>
    )
  }
  return (
    <>
      <ul className={styles.saved}>
        {plans.map(({ row, plan }) => (
          <SavedRow key={row.id} row={row} plan={plan} onOpen={() => setOpen(row.id)} onDelete={() => setDeleting(row.id)} />
        ))}
      </ul>
      {shown && <SavedSheet key={shown.row.id} plan={shown.plan} onClose={() => setOpen(null)} />}
      {deleting !== null && (
        <ConfirmDialog
          title={t.deletePlanTitle}
          confirm={t.delete}
          onConfirm={() => deleteHistory(database(), 'meal_plan_history', deleting)}
          onClose={() => setDeleting(null)}
        >
          <p>{t.deletePlanBody}</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function SavedRow({ row, plan, onOpen, onDelete }: { row: MealPlanRow; plan: PlanView | null; onOpen: () => void; onDelete: () => void }) {
  const t = useText(words)
  const foods = plan?.meals.flatMap((meal) => meal.foods) ?? []
  return (
    <li>
      <button type="button" className={styles.open} aria-label={t.openPlan(kcal(row.total_calories), formatTimestamp(row.created_at))} onClick={onOpen}>
        <span className={styles.miniCore} aria-hidden="true">
          <SliceFill
            foods={foods.map((food) => ({ food_name: food.name, calories: food.calories ?? 0, protein: food.protein ?? 0, carbs: food.carbs, fat: food.fat }))}
          />
        </span>
        <span>
          <b>{kcal(row.total_calories)}</b> {t.protein(grams(row.total_protein, 1))}
          <small className="num">{formatTimestamp(row.created_at)}</small>
          <small>{plan ? foods.map((food) => food.name).join(', ') : t.corrupted}</small>
        </span>
        <NextIcon />
      </button>
      <IconButton label={t.deletePlan} onClick={onDelete}>
        <DeleteIcon />
      </IconButton>
    </li>
  )
}

function SavedSheet({ plan, onClose }: { plan: PlanView | null; onClose: () => void }) {
  const t = useText(words)
  const [logged, setLogged] = useState(false)
  return (
    <Sheet
      title={t.savedPlan}
      onClose={onClose}
      foot={
        plan && (
          <div className={styles.foot}>
            <LogPlan plan={plan} logged={logged} onLogged={() => setLogged(true)} />
          </div>
        )
      }
    >
      {plan ? <PlanDay plan={plan} /> : <Note bad>{t.corrupted}</Note>}
    </Sheet>
  )
}
