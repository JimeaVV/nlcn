import { dayOrder, groupFoods } from '../../data/meals'
import type { FoodLogRow, MealSlot } from '../../data/schema'
import { type Tile, tileOfFood } from '../../slices/tiles'

// The day as a core sample. One geometry for the 3D version, the CSS version,
// the lead lines and the taps: pixels, measured up from the foot of the stack.

export interface Layer {
  key: string
  row: FoodLogRow
  name: string
  tile: Tile
}
export interface Dish {
  key: number
  meal: MealSlot
  name: string
  calories: number
  /** From the foot up: the most kcal carries the rest. */
  layers: Layer[]
}

export const dishesOf = (rows: readonly FoodLogRow[]): Dish[] =>
  groupFoods(rows).map(({ key, meal, name, calories, foods }) => ({
    key,
    meal,
    name,
    calories,
    layers: foods
      .map((food) => ({ key: String(food.row.id), row: food.row, name: food.name, tile: tileOfFood(food.name, food.row) }))
      .sort((a, b) => b.row.calories - a.row.calories),
  }))

/** What is pulled apart: nothing, one meal of a long day, or one dish. */
export type Open = { meal: MealSlot } | { dish: number } | null

export interface Slab {
  key: string
  tile: Tile
  y: number
  h: number
  dish: number
  row: string
  /** Not when another dish is pulled apart. */
  shown: boolean
}
export interface Row {
  key: string
  /** Middle of the text, and of the slab it belongs to (null when there is none). */
  y: number
  at: number | null
  meal: MealSlot
  dishes: Dish[]
  layer?: Layer
}
export interface Core {
  height: number
  slabs: Slab[]
  rows: Row[]
  top: number
  /** Height of the target; null without one or while something is pulled apart. */
  mark: number | null
  eaten: number
}
export interface Room {
  height: number
  rowHeight: number
  partHeight: number
  /** Kept free above the rows for the large number, on phones. */
  headroom: number
  maxRows: number
}

/** Only a scale to draw by while no target is set; never shown as a number. */
const scaleWithoutTarget = 2000
/** Between the target and the upper edge, for the frame. */
const rim = 26

/** The room over the stack for its lid, which lies slanted. */
export const headOf = (side: number) => Math.ceil(projection.edgeDrop(side) + 12)

export function layoutCore(dishes: readonly Dish[], room: Room, target: number | null, open: Open): Core {
  const eaten = dishes.reduce((sum, dish) => sum + dish.calories, 0)
  const opened = open && openedRows(dishes, open)
  if (opened && opened.length > 0) return layoutOpened(dishes, opened, room, eaten)

  const rows = dayRows(dishes, room.maxRows)
  const height = Math.max(room.height, rows.length * room.rowHeight + room.headroom)
  const scale = (height - rim) / Math.max(target ?? scaleWithoutTarget, eaten)
  const slabs: Slab[] = []
  let y = 0
  for (const row of rows) {
    const foot = y
    for (const dish of row.dishes) {
      for (const layer of dish.layers) {
        const h = layer.row.calories * scale
        slabs.push({ key: layer.key, tile: layer.tile, y, h, dish: dish.key, row: row.key, shown: true })
        y += h
      }
    }
    row.at = row.dishes.length ? (foot + y) / 2 : null
    row.y = row.at ?? y
  }
  // A meal with nothing yet stands where it will go: above what came before.
  spread(rows, room.rowHeight, height - room.headroom)
  return { height, slabs, rows, top: y, mark: target === null ? null : target * scale, eaten }
}

/** One row per dish, with the meals still empty; on a long day one per meal. */
function dayRows(dishes: readonly Dish[], maxRows: number): Row[] {
  const missing = dayOrder.filter((meal) => dishes.every((dish) => dish.meal !== meal))
  const row = (key: string, meal: MealSlot, own: Dish[]): Row => ({ key, meal, dishes: own, y: 0, at: null })
  if (dishes.length > maxRows) return dayOrder.map((meal) => row(meal, meal, dishes.filter((dish) => dish.meal === meal)))
  const all = dishes.length + missing.length <= maxRows ? dayOrder : dayOrder.filter((meal) => !missing.includes(meal))
  return all.flatMap((meal) =>
    missing.includes(meal) ? [row(meal, meal, [])] : dishes.filter((dish) => dish.meal === meal).map((dish) => row(`d${dish.key}`, meal, [dish])),
  )
}

function openedRows(dishes: readonly Dish[], open: NonNullable<Open>): Row[] {
  if ('meal' in open) {
    return dishes
      .filter((dish) => dish.meal === open.meal)
      .map((dish) => ({ key: `d${dish.key}`, meal: dish.meal, dishes: [dish], y: 0, at: null }))
  }
  const dish = dishes.find((each) => each.key === open.dish)
  return (dish?.layers ?? []).map((layer) => ({ key: layer.key, meal: dish!.meal, dishes: [dish!], layer, y: 0, at: null }))
}

/** Room for the name of what is open, above its parts. */
export const openHead = 58

/** The parts stand apart, still as thick as their kcal; everything else leaves. */
function layoutOpened(dishes: readonly Dish[], rows: Row[], room: Room, eaten: number): Core {
  const height = Math.max(room.height, rows.length * room.partHeight + openHead + 8)
  const step = Math.min(room.partHeight * 1.5, (height - openHead) / rows.length)
  const kcalOf = (row: Row) => row.layer?.row.calories ?? row.dishes[0]!.calories
  const total = rows.reduce((sum, row) => sum + kcalOf(row), 0)
  // No part may be so thick that it touches the next one.
  const scale = Math.min(0.42, ((step * rows.length) / Math.max(total, 1)) * 0.62)
  const thickness = rows.map((row) => Math.max(2.5, kcalOf(row) * scale))
  const gap = Math.max(5, (step * rows.length - thickness.reduce((a, b) => a + b, 0)) / rows.length)
  const slabs: Slab[] = []
  let y = Math.max(0, (height - openHead - step * rows.length) / 2) + gap / 2
  rows.forEach((row, index) => {
    const layers = row.layer ? [row.layer] : row.dishes[0]!.layers
    const total = Math.max(kcalOf(row), 1e-6)
    row.at = row.y = y + thickness[index]! / 2
    let foot = y
    for (const layer of layers) {
      const h = row.layer ? thickness[index]! : (layer.row.calories / total) * thickness[index]!
      slabs.push({ key: layer.key, tile: layer.tile, y: foot, h, dish: row.dishes[0]!.key, row: row.key, shown: true })
      foot += h
    }
    y += thickness[index]! + gap
  })
  spread(rows, room.partHeight, height - openHead)
  // The rest keeps its place in the order, out of sight below or above.
  const first = slabs[0]!.key
  let below = true
  for (const dish of dishes) {
    for (const layer of dish.layers) {
      if (layer.key === first || slabs.some((slab) => slab.key === layer.key)) below = false
      else slabs.push({ key: layer.key, tile: layer.tile, y: below ? -height : height * 1.6, h: 4, dish: dish.key, row: '', shown: false })
    }
  }
  return { height, slabs, rows, top: y - gap, mark: null, eaten }
}

/** Pushes rows apart without changing their order, so lead lines never cross. */
function spread(rows: Row[], rowHeight: number, ceiling: number) {
  let y = rowHeight / 2
  for (const row of rows) {
    row.y = Math.max(row.y, y)
    y = row.y + rowHeight
  }
  y = Math.max(ceiling - rowHeight / 2, rowHeight * (rows.length - 0.5))
  for (const row of rows.toReversed()) {
    row.y = Math.min(row.y, y)
    y = row.y - rowHeight
  }
}

// The view: a parallel projection of a square stack, turned and tilted.

export const turn = 0.62
export const tilt = 0.24
const cos = Math.cos(turn)
const sin = Math.sin(turn)
const sinTilt = Math.sin(tilt)

/** Everything the CSS version needs, for a stack `side` pixels wide. */
export const projection = {
  cos,
  sin,
  sinTilt,
  /** The front edge, from the middle of the stack: left, and below the foot. */
  edgeX: (side: number) => (side / 2) * (sin - cos),
  edgeDrop: (side: number) => (side / 2) * (sin + cos) * sinTilt,
  /** Half the width on screen. */
  reach: (side: number) => (side / 2) * (sin + cos),
  slopeLeft: (cos * sinTilt) / sin,
  slopeRight: (sin * sinTilt) / cos,
}

/** The slab under a tap; x from the middle of the stack, y up from its foot. */
export function slabAt(core: Core, side: number, x: number, y: number): Slab | null {
  const reach = projection.reach(side)
  if (Math.abs(x) > reach + 8) return null
  const fromEdge = x - projection.edgeX(side)
  const slope = fromEdge < 0 ? projection.slopeLeft : projection.slopeRight
  const height = y + projection.edgeDrop(side) - Math.abs(fromEdge) * slope
  // A finger is wider than a slice of lettuce: the nearest one, up to 10 px off.
  let best: Slab | null = null
  let distance = 10
  for (const slab of core.slabs) {
    if (!slab.shown) continue
    const off = Math.max(slab.y - height, height - slab.y - slab.h, 0)
    if (off < distance) [best, distance] = [slab, off]
  }
  // The upper face of the topmost slab.
  const top = core.slabs.filter((slab) => slab.shown).at(-1)
  if (!best && top && height > top.y && height < top.y + top.h + 2 * projection.edgeDrop(side)) best = top
  return best
}
