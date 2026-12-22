import { Activity, useEffect, useRef } from 'react'
import { navigate, type Page, usePage } from '../../app/nav'
import { useText } from '../../app/text'
import { Diary } from './Diary'
import { warmFoods } from './foodSearch'
import { MealPlan } from './MealPlan'
import { Saved } from './Saved'
import { words } from './text'

const tabs = ['diary', 'mealPlan', 'saved'] as const satisfies readonly Page[]
type Tab = (typeof tabs)[number]
const screens: Record<Tab, () => React.ReactNode> = { diary: Diary, mealPlan: MealPlan, saved: Saved }

export default function Food() {
  const t = useText(words)
  const page = usePage()
  // While another section is open this one keeps the tab it had.
  const last = useRef<Tab>('diary')
  const current = tabs.find((tab) => tab === page) ?? last.current
  useEffect(() => {
    last.current = current
  }, [current])
  // The list is ready before the first letter is typed.
  useEffect(() => {
    const timer = setTimeout(warmFoods, 800)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="page">
      <nav className="tabs" aria-label={t.pages}>
        {tabs.map((tab) => (
          <button key={tab} type="button" aria-current={tab === current ? 'page' : undefined} onClick={() => navigate(tab)}>
            {t[tab]}
          </button>
        ))}
      </nav>
      {tabs.map((tab) => {
        const Screen = screens[tab]
        return (
          <Activity key={tab} mode={tab === current ? 'visible' : 'hidden'}>
            <Screen />
          </Activity>
        )
      })}
    </div>
  )
}
