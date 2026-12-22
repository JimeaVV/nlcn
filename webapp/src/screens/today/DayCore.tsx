import { type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { hasWebGL } from '../../app/device'
import { formatNumber, grams, kcal } from '../../app/format'
import { useOverlay } from '../../app/nav'
import { useCalm, usePreference } from '../../app/preferences'
import { useText } from '../../app/text'
import type { MealSlot } from '../../data/schema'
import { tileUrl } from '../../slices/tiles'
import { IconButton } from '../../ui/controls'
import { CloseIcon, PlusIcon } from '../../ui/icons'
import { type Core, type Dish, headOf, layoutCore, type Open, openHead, projection, type Room, slabAt } from './core'
import type { CoreScene, View } from './three-scene'
import styles from './DayCore.module.css'
import { words } from './text'

export interface Sizes extends Room {
  /** Width of the stack's side and of the column it stands in. */
  side: number
  well: number
}

type Frame = View['frame']

/** The stack of the day, its rows, and what is pulled out of it. */
export function DayCore({
  dishes,
  target,
  sizes,
  open,
  setOpen,
  onAdd,
  children,
}: {
  dishes: readonly Dish[]
  target: number | null
  sizes: Sizes
  open: Open
  setOpen: (open: Open) => void
  onAdd: (meal: MealSlot) => void
  /** Stands above the rows while nothing is open. */
  children?: ReactNode
}) {
  const t = useText(words)
  const [focus, setFocus] = useState<string | null>(null)
  const core = useMemo(() => layoutCore(dishes, sizes, target, open), [dishes, sizes, target, open])
  const { side, well } = sizes
  const head = headOf(side)
  const foot = Math.ceil(projection.edgeDrop(side) + side * 0.03 + 14)
  const over = target !== null && core.eaten > target
  const frame: Frame = open ? 'none' : target === null ? 'unset' : over ? 'over' : 'target'
  const top = (y: number) => head + core.height - y
  const from = well / 2 + projection.reach(side) + (open ? 2 : 6)
  const text = well + 12

  const close = () => {
    setFocus(null)
    // Out of a dish of a long day: back to its meal first.
    const dish = open && 'dish' in open ? dishes.find((each) => each.key === open.dish) : undefined
    const grouped = dishes.length > sizes.maxRows && dish && dishes.filter((each) => each.meal === dish.meal).length > 1
    setOpen(grouped ? { meal: dish.meal } : null)
  }
  const openRow = (own: readonly Dish[], meal: MealSlot) => {
    setFocus(null)
    setOpen(own.length === 1 ? { dish: own[0]!.key } : { meal })
  }
  const onTap = (event: MouseEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const slab = slabAt(core, side, event.clientX - box.left - well / 2, box.bottom - foot - event.clientY)
    if (!slab) return
    const row = core.rows.find((each) => each.key === slab.row)
    if (!row) return
    if (row.layer) setFocus(focus === row.key ? null : row.key)
    else {
      openRow(row.dishes, row.meal)
      if (row.dishes.length === 1 && row.dishes[0]!.layers.length > 1) setFocus(slab.key)
    }
  }

  const openDish = open && 'dish' in open ? dishes.find((dish) => dish.key === open.dish) : undefined
  const openMeal = open && 'meal' in open ? open.meal : undefined
  const inMeal = openMeal ? dishes.filter((dish) => dish.meal === openMeal) : []

  return (
    <div className={styles.core} style={{ height: core.height + head + foot }}>
      <div className={styles.well} style={{ width: well }} onClick={onTap}>
        <Stack core={core} sizes={sizes} head={head} foot={foot} frame={frame} focus={focus} />
      </div>
      <svg className={styles.leads} aria-hidden="true">
        {core.rows.map((row) => {
          if (row.at === null && core.eaten === 0) return null
          const a = top(row.at ?? Math.min(core.top + 2, row.y))
          const b = top(row.y)
          const bend = Math.min(10, Math.abs(a - b))
          return (
            <path
              key={row.key}
              className={row.at === null ? styles.none : focus === row.key ? styles.lit : ''}
              d={`M${from} ${a}H${Math.max(from, text - 14 - bend)}L${text - 12} ${b}H${text - 5}`}
            />
          )
        })}
        {core.mark !== null && !over && <path className={styles.mark} d={`M${from} ${top(core.mark)}H${text - 5}`} />}
        {core.mark !== null && over && <path className={styles.excess} d={`M${from + 5} ${top(core.mark)}V${top(core.top)}m-5 0h5M${from} ${top(core.mark)}h5`} />}
      </svg>
      <div className={styles.side} style={{ left: text, '--row': `${open ? sizes.partHeight : sizes.rowHeight}px` } as CSSProperties}>
        {open ? (
          <Opened onClose={close} label={t.close} name={openDish?.name ?? t[openMeal ?? 'snack']}>
            {openDish ? describe(openDish) : `${t.dishes(inMeal.length)}, ${kcal(inMeal.reduce((sum, dish) => sum + dish.calories, 0))}`}
          </Opened>
        ) : (
          <>
            {core.mark !== null && !over && (
              <span className={styles.target} style={{ top: top(core.mark) }}>
                {t.target(kcal(target!))}
              </span>
            )}
            {children}
          </>
        )}
        <ul>
          {/* From the top down, as they are seen: the rows start at the floor. */}
          {core.rows.toReversed().map((row) => {
            const style = { transform: `translateY(${top(row.y)}px)` }
            const light = {
              onPointerEnter: (event: PointerEvent) => event.pointerType === 'mouse' && setFocus(row.key),
              onPointerLeave: (event: PointerEvent) => event.pointerType === 'mouse' && setFocus(null),
            }
            if (row.layer) {
              const { row: food, name } = row.layer
              return (
                <li key={row.key} style={style} className={`${styles.part} ${focus === row.key ? styles.chosen : ''}`} {...light}>
                  <b>{name}</b>
                  <span>{food.grams === null ? '' : grams(food.grams)}</span>
                  <span>{kcal(food.calories)}</span>
                  <small>
                    {t.carbs} {gram(food.carbs)}, {t.protein} {gram(food.protein)}, {t.fat} {gram(food.fat)}
                  </small>
                </li>
              )
            }
            const [first] = row.dishes
            if (!first) {
              return (
                <li key={row.key} style={style}>
                  <button type="button" className={`${styles.row} ${styles.add}`} aria-label={t.addTo(t[row.meal])} onClick={() => onAdd(row.meal)}>
                    <b>{t[row.meal]}</b>
                    <small>{t.addFood}</small>
                    <PlusIcon />
                  </button>
                </li>
              )
            }
            const total = row.dishes.reduce((sum, dish) => sum + dish.calories, 0)
            const single = row.dishes.length === 1
            const name = single ? first.name : t[row.meal]
            return (
              <li key={row.key} style={style} {...light}>
                <button type="button" className={styles.row} aria-label={t.openDish(name, kcal(total))} onClick={() => openRow(row.dishes, row.meal)}>
                  <b>{name}</b>
                  <span>{formatNumber(total)}</span>
                  <small>{!single ? t.dishes(row.dishes.length) : openMeal ? describeGrams(first) : t[row.meal]}</small>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

const gram = (value: number) => grams(value, value < 10 && value % 1 !== 0 ? 1 : 0)

/** The weight of a dish, only when every part has one. */
function describeGrams(dish: Dish) {
  const all = dish.layers.map((layer) => layer.row.grams)
  return all.every((value) => value !== null) ? grams(all.reduce<number>((sum, value) => sum + value!, 0)) : ''
}
const describe = (dish: Dish) => [kcal(dish.calories), describeGrams(dish)].filter(Boolean).join(', ')

/** The name of what is pulled apart. The phone's back button puts it back. */
function Opened({ name, label, onClose, children }: { name: string; label: string; onClose: () => void; children: ReactNode }) {
  useOverlay(onClose)
  return (
    <div className={styles.head} style={{ height: openHead }} role="status">
      <div>
        <h2>{name}</h2>
        <p>{children}</p>
      </div>
      <IconButton label={label} onClick={onClose}>
        <CloseIcon />
      </IconButton>
    </div>
  )
}

interface StackProps {
  core: Core
  sizes: Sizes
  head: number
  foot: number
  frame: Frame
  focus: string | null
}

/** 3D once it is there; the same stack in CSS before that, or without WebGL. */
function Stack(props: StackProps) {
  const { core, sizes, head, foot, frame, focus } = props
  const [solid, setSolid] = useState(hasWebGL)
  const [ready, setReady] = useState(false)
  // The CSS stack waits a moment, or it would flash past before the 3D one.
  const [late, setLate] = useState(!solid)
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<CoreScene | null>(null)
  const theme = usePreference('selected_app_style')
  const calm = useCalm()
  const view: View = { core, width: sizes.well, height: core.height + head + foot, side: sizes.side, foot, frame, focus }
  const latest = useRef(view)

  useEffect(() => {
    if (!solid) return
    let gone = false
    const timer = setTimeout(() => setLate(true), 600)
    const giveUp = (error?: unknown) => {
      if (error) console.error(error)
      if (gone) return
      setSolid(false)
      setLate(true)
    }
    import('./three-scene').then(({ createCoreScene }) => {
      if (gone) return
      scene.current = createCoreScene(host.current!, () => setReady(true), giveUp)
      scene.current.draw(latest.current)
    }).catch(giveUp)
    return () => {
      gone = true
      clearTimeout(timer)
      scene.current?.dispose()
      scene.current = null
      setReady(false)
    }
  }, [solid])
  useEffect(() => {
    latest.current = view
    scene.current?.draw(view)
  })
  useEffect(() => scene.current?.recolour(), [theme, calm])

  return (
    <>
      {solid && <div ref={host} className={styles.canvas} aria-hidden="true" />}
      {late && !ready && <FlatStack {...props} />}
    </>
  )
}

const degrees = (slope: number) => (Math.atan(slope) * 180) / Math.PI
const { cos, sin, sinTilt } = projection

/** A square lying in the view, `inset` pixels larger than the stack on every side. */
const lying = (side: number, inset: number): CSSProperties => {
  const size = side + inset * 2
  return {
    width: size,
    height: size,
    // From the far left corner: along x to the right and back, along z to the right and forward.
    transform: `translate(${(-size / 2) * (cos + sin)}px, ${size - (size / 2) * (cos - sin) * sinTilt}px) matrix(${cos}, ${-sin * sinTilt}, ${sin}, ${cos * sinTilt}, 0, 0)`,
  }
}

function FlatStack({ core, sizes, foot, frame, focus }: StackProps) {
  const { side, well } = sizes
  const shown = core.slabs.filter((slab) => slab.shown)
  const highest = shown.at(-1)
  const edge = { left: well / 2 + projection.edgeX(side), bottom: foot - projection.edgeDrop(side) }
  const cap = frame === 'unset' ? core.height - 26 : core.mark
  const inset = side > 100 ? 8 : 5
  const reach = projection.reach(side + inset * 2)
  const farLeft = ((side + inset * 2) / 2) * (cos - sin) * sinTilt
  const farRight = ((side + inset * 2) / 2) * (cos + sin) * sinTilt
  const dim = (key: string, row: string) => (focus !== null && focus !== key && focus !== row ? styles.dim : '')
  const face = (left: boolean) => (
    <div
      className={`${styles.face} ${left ? styles.shade : ''}`}
      style={{
        ...edge,
        width: side * (left ? sin : cos),
        ...(left && { left: edge.left - side * sin }),
        transformOrigin: left ? '100% 100%' : '0 100%',
        transform: `skewY(${left ? degrees(projection.slopeLeft) : -degrees(projection.slopeRight)}deg)`,
      }}
    >
      {shown.map((slab) => (
        <i
          key={slab.key}
          className={dim(slab.key, slab.row)}
          style={{ bottom: slab.y, height: Math.max(1, slab.h - 0.7), backgroundImage: `url(${tileUrl(slab.tile)})`, backgroundSize: Math.max(side, 90) }}
        />
      ))}
    </div>
  )
  const middle = { left: well / 2 }
  // Upper faces: only the topmost one is seen, or each one when pulled apart.
  const lids = frame === 'none' ? shown.filter((slab, i) => shown[i + 1]?.y !== slab.y + slab.h) : highest ? [highest] : []
  return (
    <div className={`${styles.flat} ${frame === 'over' ? styles.over : frame === 'unset' ? styles.unset : ''}`} aria-hidden="true">
      <div className={styles.base} style={{ ...middle, bottom: foot, ...lying(side, inset + 2) }} />
      {cap !== null && (
        <>
          <b className={styles.post} style={{ left: well / 2 - reach, bottom: foot + farLeft, height: cap }} />
          <b className={styles.post} style={{ left: well / 2 + ((side + inset * 2) / 2) * (cos - sin), bottom: foot + farRight, height: cap }} />
          <div className={`${styles.frame} ${styles.back}`} style={{ ...middle, bottom: foot + cap, ...lying(side, inset) }} />
        </>
      )}
      {face(true)}
      {face(false)}
      {lids.map((slab) => (
        <div
          key={slab.key}
          className={`${styles.lid} ${dim(slab.key, slab.row)}`}
          style={{ ...middle, bottom: foot + slab.y + slab.h, ...lying(side, 0), backgroundImage: `url(${tileUrl(slab.tile)})` }}
        />
      ))}
      {cap !== null && <div className={`${styles.frame} ${styles.front}`} style={{ ...middle, bottom: foot + cap, ...lying(side, inset) }} />}
    </div>
  )
}
