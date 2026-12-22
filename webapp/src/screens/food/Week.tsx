import { type CSSProperties, useMemo } from 'react'
import { formatNumber, formatWeekday, kcal } from '../../app/format'
import { useLanguage } from '../../app/preferences'
import { useRows } from '../../app/store'
import { useText } from '../../app/text'
import { groupFoods } from '../../data/meals'
import { addDays, type DayKey, dayNumber, dayToDate } from '../../engine/days'
import { sumTotals } from '../../engine/macroSplit'
import { SliceFill } from '../../slices'
import styles from './diary.module.css'
import { words } from './text'

/** The seven days shown with [day]: today is always at the end of its week. */
export function weekOf(day: DayKey, today: DayKey): DayKey[] {
  const back = Math.floor((dayNumber(today) - dayNumber(day)) / 7) * 7
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6 - back))
}

/** Seven days as small cores side by side: height is kcal, the line is the target. */
export function Week({ day, today, target, onPick }: { day: DayKey; today: DayKey; target: number | null; onPick: (day: DayKey) => void }) {
  const t = useText(words)
  const language = useLanguage()
  const { food_log } = useRows()
  const first = weekOf(day, today)[0]!
  const days = useMemo(() => {
    const byDay = Map.groupBy(food_log.filter((row) => row.logged_date >= first), (row) => row.logged_date)
    return weekOf(first, addDays(first, 6)).map((day) => {
      const rows = (byDay.get(day) ?? []).toSorted((a, b) => a.id - b.id)
      return { day, eaten: sumTotals(rows).calories, foods: groupFoods(rows).flatMap((group) => group.foods.map(({ row }) => row)) }
    })
  }, [food_log, first])
  const logged = days.some((one) => one.eaten > 0)
  const top = Math.max(target ? target * 1.12 : 1, ...days.map((one) => one.eaten), 1)
  return (
    <section className={`${styles.week} ${logged ? '' : styles.bare}`} aria-label={t.week} style={{ '--target': target ? target / top : 0 } as CSSProperties}>
      {target !== null && logged && <p className={styles.targetLabel}>{t.targetLine(kcal(target))}</p>}
      <div className={styles.cores}>
        {target !== null && logged && <i className={styles.targetLine} />}
        {days.map((one) => (
          <button
            key={one.day}
            type="button"
            aria-pressed={one.day === day}
            aria-label={t.dayInWeek(`${formatWeekday(one.day, language)} ${Number(one.day.slice(8))}`, one.eaten > 0 ? kcal(one.eaten) : t.nothing)}
            onClick={() => onPick(one.day)}
          >
            <span className={styles.well}>
              <span className={styles.core} style={{ height: `${(one.eaten / top) * 100}%` }}>
                <SliceFill foods={one.foods} />
              </span>
            </span>
            <span className={`${styles.kcal} ${target !== null && one.eaten > target ? styles.over : ''}`}>
              {one.eaten > 0 ? formatNumber(one.eaten) : '–'}
            </span>
            <span className={styles.weekday}>{shortWeekday(one.day, language)}</span>
            <span className={styles.date}>{Number(one.day.slice(8))}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function shortWeekday(day: DayKey, language: 'vi' | 'en') {
  const index = dayToDate(day).getDay()
  return language === 'vi' ? (index === 0 ? 'CN' : `T${index + 1}`) : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index]
}
