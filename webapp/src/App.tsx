import { Activity, Component, type ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { lazyWithPreload, readMark, writeMark } from './app/device'
import { navigate, type Page, usePage } from './app/nav'
import { useLanguage } from './app/preferences'
import { rest, useNow } from './screens/workout/rest'
import { clock, secondsLeft } from './screens/workout/restTime'
import type { Opened } from './app/store'
import { defineText, useText } from './app/text'
import { Button, IconButton, Loading, Note } from './ui/controls'
import { FoodIcon, ProfileIcon, ScanIcon, SettingsIcon, TodayIcon, WorkoutIcon } from './ui/icons'
import { Notices, notify } from './ui/overlays'
import styles from './App.module.css'

const words = defineText({
  vi: {
    today: 'Hôm nay',
    food: 'Ăn uống',
    scan: 'Quét',
    workout: 'Tập luyện',
    profile: 'Hồ sơ',
    settings: 'Cài đặt',
    main: 'Chính',
    home: 'MacroRunner, xem trang mở đầu',
    loading: 'Đang tải',
    imported: 'Đã chuyển dữ liệu từ bản cũ sang.',
    importFailed: 'Chưa chuyển được dữ liệu của bản cũ. Dữ liệu đó vẫn còn trong máy, lần mở sau app sẽ thử lại.',
    notLasting: 'Trình duyệt này không cho lưu dữ liệu, có thể do đang ở chế độ ẩn danh. Đóng trang là mất những gì bạn ghi.',
    broken: 'Màn này bị lỗi',
    brokenBody: 'Dữ liệu của bạn vẫn còn. Tải lại trang để dùng tiếp.',
    reload: 'Tải lại trang',
  },
  en: {
    today: 'Today',
    food: 'Food',
    scan: 'Scan',
    workout: 'Workout',
    profile: 'Profile',
    settings: 'Settings',
    main: 'Main',
    home: 'MacroRunner, see the opening page',
    loading: 'Loading',
    imported: 'Your data from the old version is here.',
    importFailed: 'Your data from the old version could not be brought over. It is still on this device; the app tries again next time.',
    notLasting: 'This browser does not let the app store anything, perhaps because the window is private. What you log is lost when you close it.',
    broken: 'This screen has a problem',
    brokenBody: 'Your data is safe. Reload the page to continue.',
    reload: 'Reload the page',
  },
})

const Opening = lazyWithPreload(() => import('./screens/opening/Opening'))
const Scan = lazyWithPreload(() => import('./screens/scan/Scan'))
const screens = {
  today: lazyWithPreload(() => import('./screens/today/Today')),
  food: lazyWithPreload(() => import('./screens/food/Food')),
  workout: lazyWithPreload(() => import('./screens/workout/Workout')),
  profile: lazyWithPreload(() => import('./screens/profile/Profile')),
  settings: lazyWithPreload(() => import('./screens/settings/Settings')),
}
type Screen = keyof typeof screens
const screenOf: Record<Exclude<Page, 'opening' | 'scan'>, Screen> = {
  today: 'today',
  diary: 'food',
  mealPlan: 'food',
  saved: 'food',
  workout: 'workout',
  history: 'workout',
  profile: 'profile',
  settings: 'settings',
}
const tabs = [
  ['today', 'today', TodayIcon],
  ['food', 'diary', FoodIcon],
  ['scan', 'scan', ScanIcon],
  ['workout', 'workout', WorkoutIcon],
  ['profile', 'profile', ProfileIcon],
] as const

export function App({ opened }: { opened: Opened }) {
  const page = usePage()
  const t = useText(words)
  useLanguage()
  useEffect(() => {
    if (opened.imported === 'imported') notify(t.imported)
    // Everything the app may need next, once the first screen is up.
    const timer = setTimeout(() => {
      for (const screen of Object.values(screens)) screen.preload()
      Scan.preload()
    }, 2500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      {page === 'opening' ? (
        <Broken key="opening">
          <Suspense fallback={null}>
            <Opening
              onEnter={() => {
                writeMark('opened', '1')
                navigate('today', { replace: true })
              }}
            />
          </Suspense>
        </Broken>
      ) : page === 'scan' ? (
        <Broken key="scan">
          <Suspense fallback={<Loading label={t.loading} />}>
            <Scan />
          </Suspense>
        </Broken>
      ) : null}
      <Shell page={page} opened={opened} />
      <Notices />
    </>
  )
}

function Shell({ page, opened }: { page: Page; opened: Opened }) {
  const t = useText(words)
  const current = page === 'opening' || page === 'scan' ? null : screenOf[page]
  // A screen stays mounted once seen: a half-typed form or a running rest
  // timer is still there when the person comes back.
  const [seen, setSeen] = useState<readonly Screen[]>([])
  if (current && !seen.includes(current)) setSeen([...seen, current])
  useScrollPerPage(page)

  if (seen.length === 0) return null
  return (
    <div className={styles.app} hidden={current === null}>
      <header className={styles.bar}>
        <button type="button" className={styles.brand} aria-label={t.home} onClick={() => navigate('opening')}>
          <img src="/logo.png" alt="" width="28" height="28" />
          MacroRunner
        </button>
        <nav className={styles.top} aria-label={t.main}>
          {tabs.map(([name, to]) => (
            <Tab key={name} name={name} to={to} current={current} label={t[name]} />
          ))}
        </nav>
        <IconButton label={t.settings} aria-current={current === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}>
          <SettingsIcon />
        </IconButton>
      </header>
      {!opened.lasting && (
        <div className={styles.warning}>
          <Note bad>{t.notLasting}</Note>
        </div>
      )}
      {opened.imported === 'failed' && (
        <div className={styles.warning}>
          <Note bad>{t.importFailed}</Note>
        </div>
      )}
      {seen.map((name) => {
        const Screen = screens[name]
        return (
          <Activity key={name} mode={name === current ? 'visible' : 'hidden'}>
            <main className={styles.screen}>
              <Broken>
                <Suspense fallback={<Loading label={t.loading} />}>
                  <Screen />
                </Suspense>
              </Broken>
            </main>
          </Activity>
        )
      })}
      <nav className={styles.bottom} aria-label={t.main}>
        {tabs.map(([name, to, Icon]) => (
          <Tab key={name} name={name} to={to} current={current} label={t[name]}>
            <Icon />
          </Tab>
        ))}
      </nav>
    </div>
  )
}

function Tab({
  name,
  to,
  current,
  label,
  children,
}: {
  name: (typeof tabs)[number][0]
  to: Page
  current: Screen | null
  label: string
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      className={name === 'scan' ? styles.scan : undefined}
      aria-current={name === current ? 'page' : undefined}
      onPointerDown={() => (name === 'scan' ? Scan : screens[name]).preload()}
      onClick={() => (name === current ? scrollTo({ top: 0, behavior: 'smooth' }) : navigate(to))}
    >
      {children}
      <span>{label}</span>
      {name === 'workout' && current !== 'workout' && <RestClock />}
    </button>
  )
}

/** How long the rest still runs, seen from the other screens. */
function RestClock() {
  const value = rest.use()
  const running = value !== null && !value.rang
  const now = useNow(running)
  return running ? <b className={styles.rest}>{clock(secondsLeft(value, now))}</b> : null
}

/** Each page comes back where it was left; a new one starts at the top. */
function useScrollPerPage(page: Page) {
  const places = useRef(new Map<Page, number>())
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const remember = () => places.current.set(page, scrollY)
    addEventListener('scroll', remember, { passive: true })
    return () => removeEventListener('scroll', remember)
  }, [page])
  useLayoutEffect(() => {
    scrollTo({ top: places.current.get(page) ?? 0, behavior: 'instant' })
  }, [page])
}

class Broken extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override componentDidCatch(error: unknown) {
    console.error(error)
    // A tab left open over a new version asks for a file that is gone.
    if (!/module|preload/i.test(String(error)) || !navigator.onLine) return
    if (Date.now() - Number(readMark('reloaded') ?? 0) < 60_000) return
    writeMark('reloaded', String(Date.now()))
    if (readMark('reloaded')) location.reload()
  }
  override render() {
    return this.state.failed ? <BrokenScreen /> : this.props.children
  }
}

function BrokenScreen() {
  const t = useText(words)
  return (
    <div className="page">
      <h1 className="page-title">{t.broken}</h1>
      <p className="page-lead">{t.brokenBody}</p>
      <Button look="main" onClick={() => location.reload()} style={{ marginTop: 20 }}>
        {t.reload}
      </Button>
    </div>
  )
}
