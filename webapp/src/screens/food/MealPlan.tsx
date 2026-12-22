import { useEffect, useRef, useState } from 'react'
import { formatNumber, kcal, kg } from '../../app/format'
import { navigate } from '../../app/nav'
import { useLanguage } from '../../app/preferences'
import { database, keepStorage, useRows, useToday } from '../../app/store'
import { useText } from '../../app/text'
import { foodsOn, saveMealPlan } from '../../data/diary'
import { sumTotals } from '../../engine/macroSplit'
import type { NutritionTargets } from '../../engine/nutritionTargets'
import type { UserProfile } from '../../engine/profile'
import type { VnMealPlan } from '../../engine/vnMealPlanner'
import { Button, Note } from '../../ui/controls'
import { CheckIcon } from '../../ui/icons'
import { Dialog, notify } from '../../ui/overlays'
import { useGoal } from './day'
import { logFoods } from './log'
import { planRows, readPlan } from './plan'
import { NoPlanError, planDay } from './planner'
import { PlanDay } from './PlanView'
import styles from './plan.module.css'
import { names, words } from './text'

type Work =
  | { state: 'idle' }
  | { state: 'working' }
  | { state: 'failed'; unavailable: boolean }
  | { state: 'ready'; plan: VnMealPlan; targets: NutritionTargets }
/** What was asked for, so that an answer for an older profile is not shown. */
type Asked = Work & { key: string }

const keyOf = (profile: UserProfile | null) => JSON.stringify(profile)

export function MealPlan() {
  const t = useText(words)
  const goal = useGoal()
  const key = keyOf(goal.profile)
  const [asked, setAsked] = useState<Asked>({ state: 'idle', key })
  const stop = useRef<AbortController | null>(null)
  const stale = asked.key !== key
  const work: Work = stale ? { state: 'idle' } : asked
  // The search for the old profile is of no use any more.
  useEffect(() => {
    if (!stale) return
    stop.current?.abort()
    setAsked((old) => (old.state === 'working' ? { ...old, state: 'idle' } : old))
  }, [stale])
  const language = useLanguage()

  if (!goal.profile) {
    return (
      <div className={styles.empty}>
        <h1 className="page-title">{t.needProfile}</h1>
        <p className="page-lead">{t.needProfileBody}</p>
        <Button look="main" onClick={() => navigate('profile')}>
          {t.openProfile}
        </Button>
      </div>
    )
  }
  const { profile, targets } = goal

  const generate = async () => {
    if (!targets) return
    stop.current?.abort()
    const control = new AbortController()
    stop.current = control
    setAsked({ state: 'working', key })
    try {
      const plan = await planDay(
        {
          dailyCalories: targets.target_calories,
          proteinTarget: targets.protein_target,
          bodyWeightKg: profile.weight,
          goal: profile.goal,
          seed: Math.floor(Math.random() * 0x7fffffff),
          language,
        },
        control.signal,
      )
      if (!control.signal.aborted) setAsked({ state: 'ready', key, plan, targets })
    } catch (error) {
      if (control.signal.aborted) return
      console.error(error)
      setAsked({ state: 'failed', key, unavailable: error instanceof NoPlanError })
    }
  }
  const cancel = () => {
    stop.current?.abort()
    setAsked({ state: 'idle', key })
  }
  const working = work.state === 'working'

  return (
    <div className={styles.columns}>
      <div className={styles.aside}>
        <Targets profile={profile} targets={targets} />
        {goal.issue && (
          <Note bad>
            <Issue issue={goal.issue} />
          </Note>
        )}
        {stale && asked.state !== 'idle' && <Note>{t.dropped}</Note>}
        {work.state === 'failed' && <Note bad>{work.unavailable ? t.noPlan : t.planFailed}</Note>}
        {working ? (
          <div className={styles.working} role="status">
            <div className="loading">
              <i />
            </div>
            <p>
              <b>{t.working}</b>
            </p>
            <Button onClick={cancel}>{t.cancel}</Button>
          </div>
        ) : (
          <Button look={work.state === 'ready' ? 'quiet' : 'main'} wide disabled={!targets} onClick={generate}>
            {work.state === 'ready' ? t.again : t.generate}
          </Button>
        )}
        {work.state === 'idle' && <p className="dim">{t.planLead}</p>}
      </div>
      <div>{work.state === 'ready' && <Ready key={work.plan.seed} work={work} />}</div>
    </div>
  )
}

const Issue = ({ issue }: { issue: keyof (typeof names)['vi']['issues'] }) => useText(names).issues[issue]

function Targets({ profile, targets }: { profile: UserProfile; targets: NutritionTargets | null }) {
  const t = useText(words)
  const { goals } = useText(names)
  const source = (from: 'manual' | 'estimated') => (from === 'manual' ? t.manualSource : t.estimatedSource)
  return (
    <section className={styles.targets}>
      <h1>{goals[profile.goal]}</h1>
      {targets && (
        <div className={styles.numbers}>
          <p>
            <b>{formatNumber(targets.target_calories)}</b> kcal
          </p>
          <p>
            <b>{formatNumber(targets.protein_target, 1)}</b> g {t.ofProtein}
          </p>
        </div>
      )}
      <p className="dim num">
        {t.body(kg(profile.weight), formatNumber(profile.height), profile.age)}.
        {targets && ` ${t.sources(source(targets.calorie_source), source(targets.protein_source))}.`}
      </p>
      <Button look="text" onClick={() => navigate('profile')}>
        {t.editProfile}
      </Button>
    </section>
  )
}

function Ready({ work }: { work: Extract<Work, { state: 'ready' }> }) {
  const t = useText(words)
  const [view] = useState(() => readPlan({ ...work.targets, data: work.plan }))
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<number | null>(null)
  // Deleted from the saved plans, it can be saved again.
  const saved = useRows().meal_plan_history.some((row) => row.id === savedId)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // On a phone the plan starts below the button that asked for it.
    if (innerWidth < 900) box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [])
  const save = async () => {
    setSaving(true)
    try {
      setSavedId(await saveMealPlan(database(), work.targets, work.plan))
      keepStorage()
      notify(t.planSaved)
    } catch (error) {
      console.error(error)
      notify(t.planSaveFailed, { bad: true })
    }
    setSaving(false)
  }
  return (
    <div ref={box} className={styles.ready}>
      <h2 className={styles.title}>{t.planTitle}</h2>
      <PlanDay plan={view} />
      <div className={styles.actions}>
        <LogPlan plan={view} />
        <Button busy={saving} disabled={saved} onClick={save}>
          {saved && <CheckIcon />}
          {saved ? t.savedOnce : t.save}
        </Button>
      </div>
    </div>
  )
}

/** Puts every food of a plan into today's diary, once a day unless it is taken back. */
export function LogPlan({ plan }: { plan: ReturnType<typeof readPlan> }) {
  const t = useText(words)
  const today = useToday()
  const [busy, setBusy] = useState(false)
  const [ids, setIds] = useState<readonly number[]>([])
  const [asking, setAsking] = useState(false)
  const { inMeal } = useText(names)
  const foods = foodsOn(useRows(), today)
  const logged = foods.some((row) => ids.includes(row.id))
  const rows = planRows(plan)
  if (!rows) return <p className="dim">{t.noPortions}</p>
  const eaten = sumTotals(foods).calories
  const taken = new Set(foods.map((food) => food.meal))
  const free = rows.filter(({ meal }) => !taken.has(meal))
  const log = async (chosen: typeof rows) => {
    setAsking(false)
    setBusy(true)
    setIds((await logFoods(today, chosen, t.planLogged(chosen.length), 'mealPlan')) ?? [])
    setBusy(false)
  }
  return (
    <>
      <Button look="main" busy={busy} disabled={logged} onClick={() => (foods.length > 0 ? setAsking(true) : void log(rows))}>
        {logged && <CheckIcon />}
        {logged ? t.logged : t.log}
      </Button>
      {asking && (
        <Dialog
          title={t.logTwiceTitle}
          onClose={() => setAsking(false)}
          actions={<Button onClick={() => setAsking(false)}>{t.cancelLog}</Button>}
        >
          <p>{t.logTwice(kcal(eaten), kcal(eaten + rows.reduce((sum, { food }) => sum + food.calories, 0)))}</p>
          <div className={styles.which}>
            {free.length > 0 && (
              <Button look="main" wide onClick={() => log(free)}>
                {t.logFreeMeals([...new Set(free.map(({ meal }) => inMeal[meal]))].join(', '))}
              </Button>
            )}
            <Button look={free.length > 0 ? 'quiet' : 'main'} wide onClick={() => log(rows)}>
              {t.logAllMeals}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
