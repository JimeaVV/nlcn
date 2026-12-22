import { parseCsv } from './csv'
import { roundHalfAway, roundLikePython } from './numbers'
import { type NutritionGoal, nutritionGoals } from './profile'
import { DartRandom } from './random'
import {
  hasNutrition,
  type Language,
  nameOf,
  partGrams,
  type Per100g,
  type VnComponent,
  type VnDish,
  type VnFoodData,
} from './vnFood'

/**
 * Above this daily target a snack joins the three meals: single meals of
 * 1000+ kcal look unreal.
 */
const snackFromCalories = 2600

/**
 * Upper bound on search nodes per meal. It replaces a wall-clock limit so the
 * same seed gives the same plan on every device.
 */
const defaultNodeBudget = 300_000
const gramsPerBowlOfRice = 150

/** Whole dishes within this share of the meal's calories count as equal. */
const nearTie = 0.12

/** Up to this size a cutting meal keeps rice to 200 g; above it, 300 g. */
const cutFullMeal = 600

const proteinShortageWeight = 120
const calorieOvershootRatio = 1.12

export const mealNames = ['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const
export type MealName = (typeof mealNames)[number]

const tagKinds = ['dish', 'combo', 'soup', 'staple', 'main', 'side'] as const
type TagKind = (typeof tagKinds)[number]
type ItemKind = Exclude<TagKind, 'combo'>

/** Which dishes and components the planner may use (meal_plan.csv). */
export interface MealPlanTag {
  code: string
  kind: TagKind
  slots: ReadonlySet<MealName>
  goals: ReadonlySet<NutritionGoal>
}

export class MealPlanUnavailableError extends Error {}

export function parseMealPlanTags(csv: string): MealPlanTag[] {
  const slotNames: Record<string, MealName> = {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
  }
  const split = (value: string | undefined) => (value ?? '').split('|').map((part) => part.trim()).filter(Boolean)
  const known = <T>(value: T | undefined, text: string): T => {
    if (value === undefined) throw new Error(`Unknown value in meal_plan.csv: ${text}`)
    return value
  }
  return parseCsv(csv).map((row) => ({
    code: row['code']!,
    kind: known(tagKinds.find((kind) => kind === row['kind']), row['kind']!),
    slots: new Set(split(row['slots']).map((slot) => known(slotNames[slot], slot))),
    goals: new Set(split(row['goals']).map((goal) => known(nutritionGoals.find((g) => g === goal), goal))),
  }))
}

interface Nutrition {
  calories: number
  protein: number
  carbs: number
  fat: number
}

/**
 * How far a meal is from its targets; 0 is a perfect match. Protein shortage
 * weighs most, protein beyond 120% of the target a little, and every kcal of
 * error counts once.
 */
export function scoreMeal(meal: Nutrition, targetCalories: number, targetProtein: number): number {
  const shortage = Math.max(0, targetProtein - meal.protein)
  const excess = Math.max(0, meal.protein - targetProtein * 1.2)
  const calorieError = Math.abs(meal.calories - targetCalories)
  const carbRatio = (meal.carbs * 4) / Math.max(meal.calories, 1)
  const fatRatio = (meal.fat * 9) / Math.max(meal.calories, 1)
  const macroPenalty = (Math.max(0, 0.2 - carbRatio) + Math.max(0, fatRatio - 0.4)) * 50
  return shortage * proteinShortageWeight + excess * 15 + calorieError + macroPenalty
}

/** Snake case: a plan is saved as is in meal_plan_history.plan_json. */
export interface PlanItem {
  code: string
  name: string
  display_name: string
  food_group: ItemKind
  portion_g: number
  serving_calo: number
  serving_protein: number
  serving_carb: number
  serving_fat: number
  suggested_prep: string
}

export interface PlannedMeal {
  items: PlanItem[]
  target_calo: number
  target_protein: number
  calo: number
  protein: number
  carb: number
  fat: number
  protein_difference: number
  score: number
  search: { nodes: number; pruned: number; budget_exhausted: boolean }
}

export interface VnMealPlan {
  planner: 'vn'
  seed: number
  meals: Partial<Record<MealName, PlannedMeal>>
  target_calo: number
  protein_target: number
  protein_per_kg: number
  body_weight_kg: number
  total_calo: number
  total_protein: number
  total_carb: number
  total_fat: number
  calorie_difference: number
  protein_difference: number
  /** Seconds the search took. */
  time: number
}

export interface MealPlanOptions {
  dailyCalories: number
  proteinTarget: number
  bodyWeightKg: number
  goal: NutritionGoal
  seed: number
  language?: Language
  nodeBudget?: number
  calorieBound?: boolean
}

const round = roundLikePython

/**
 * Plans a day of realistic Vietnamese meals for the user's targets: a port of
 * lib/engine/vn_meal_planner.dart that gives the same plan for the same seed
 * (test/engine-parity.test.ts).
 *
 * Breakfast is a whole dish scaled to a few serving sizes. Lunch and dinner
 * are a whole dish or a cơm phần that Branch & Bound builds from rice, one or
 * two mains, vegetables and an optional soup.
 */
export function generateVnMealPlan(
  data: VnFoodData,
  tags: readonly MealPlanTag[],
  options: MealPlanOptions,
): VnMealPlan {
  const { dailyCalories, proteinTarget, bodyWeightKg, goal, seed } = options
  if (!(dailyCalories > 0 && proteinTarget > 0 && Number.isFinite(dailyCalories + proteinTarget))) {
    throw new RangeError('Daily targets must be finite and greater than 0.')
  }
  const started = performance.now()
  const planner = new Planner(data, tags, options)
  const ratios: Partial<Record<MealName, number>> =
    dailyCalories >= snackFromCalories
      ? { Breakfast: 0.25, Lunch: 0.3, Dinner: 0.3, Snack: 0.15 }
      : goal === 'lose'
        ? // A light breakfast and fuller main meals, as people cutting eat.
          { Breakfast: 0.25, Lunch: 0.375, Dinner: 0.375 }
        : { Breakfast: 0.3, Lunch: 0.35, Dinner: 0.35 }
  const hasSnack = ratios.Snack !== undefined

  // Vietnamese breakfasts and snacks carry little protein, so they get a
  // smaller share of it; lunch and dinner take the rest.
  let smallShares = 0
  for (const share of hasSnack ? [0.2, 0, 0, 0.05] : [0.2, 0, 0]) smallShares += share
  const mainShare = (1 - smallShares) / 2
  const proteinShares: Record<MealName, number> = { Breakfast: 0.2, Snack: 0.05, Lunch: mainShare, Dinner: mainShare }

  // Whole-dish meals are planned first; whatever they miss carries over to
  // lunch and dinner, whose rice combos can absorb it.
  const order: MealName[] = hasSnack ? ['Breakfast', 'Snack', 'Lunch', 'Dinner'] : ['Breakfast', 'Lunch', 'Dinner']
  const planned: Partial<Record<MealName, PlannedMeal>> = {}
  let leftCalories = dailyCalories
  let leftProtein = proteinTarget
  let leftCalorieShare = 1
  let leftProteinShare = 1
  const total: Nutrition = { calories: 0, protein: 0, carbs: 0, fat: 0 }
  for (const slot of order) {
    const meal = planner.planMeal(
      slot,
      Math.max(100, leftCalories * (ratios[slot]! / leftCalorieShare)),
      Math.max(1, leftProtein * (proteinShares[slot] / leftProteinShare)),
    )
    planned[slot] = meal
    leftCalories -= meal.calo
    leftProtein -= meal.protein
    leftCalorieShare -= ratios[slot]!
    leftProteinShare -= proteinShares[slot]
    total.calories += meal.calo
    total.protein += meal.protein
    total.carbs += meal.carb
    total.fat += meal.fat
  }
  const meals: VnMealPlan['meals'] = {}
  for (const slot of mealNames) if (planned[slot]) meals[slot] = planned[slot]
  return {
    planner: 'vn',
    seed,
    meals,
    target_calo: round(dailyCalories),
    protein_target: round(proteinTarget),
    protein_per_kg: round(proteinTarget / bodyWeightKg),
    body_weight_kg: round(bodyWeightKg),
    total_calo: round(total.calories),
    total_protein: round(total.protein),
    total_carb: round(total.carbs),
    total_fat: round(total.fat),
    calorie_difference: round(total.calories - dailyCalories),
    protein_difference: round(total.protein - proteinTarget),
    time: round((performance.now() - started) / 1000, 6),
  }
}

/** One way to fill a meal slot: a portion of a component or a whole dish. */
interface Choice extends Nutrition {
  code: string
  kind: ItemKind
  name: string
  label: string
  grams: number
  detail: string
  /** Position among the main choices, so a pair of mains is tried once. */
  order: number
}

/** A combo position: one of the options, or none if optional. */
interface Group {
  options: Choice[]
  optional: boolean
  minCalories: number
  maxCalories: number
  maxProtein: number
}

const group = (options: Choice[], optional = false): Group => ({
  options,
  optional,
  minCalories: optional ? 0 : Math.min(...options.map((choice) => choice.calories)),
  maxCalories: Math.max(...options.map((choice) => choice.calories)),
  maxProtein: Math.max(...options.map((choice) => choice.protein)),
})

interface Stats {
  nodes: number
  pruned: number
  budget_exhausted: boolean
}

/** Grams, and the count of natural units they are shown as, if any. */
type Portion = readonly [grams: number, units: number | null]
type Food = VnComponent & Per100g

class Planner {
  readonly #data: VnFoodData
  readonly #tags: readonly MealPlanTag[]
  readonly #goal: NutritionGoal
  readonly #language: Language
  readonly #nodeBudget: number
  readonly #calorieBound: boolean
  readonly #random: DartRandom
  readonly #usedDishes = new Set<string>()
  readonly #usedMains = new Set<string>()

  constructor(data: VnFoodData, tags: readonly MealPlanTag[], options: MealPlanOptions) {
    this.#data = data
    this.#tags = tags
    this.#goal = options.goal
    this.#language = options.language ?? 'vi'
    this.#nodeBudget = options.nodeBudget ?? defaultNodeBudget
    this.#calorieBound = options.calorieBound ?? true
    this.#random = new DartRandom(options.seed)
  }

  #tagged(kind: TagKind, slot: MealName): MealPlanTag[] {
    return this.#tags.filter((tag) => tag.kind === kind && tag.slots.has(slot) && tag.goals.has(this.#goal))
  }

  #dishes(kind: TagKind, slot: MealName): VnDish[] {
    return this.#tagged(kind, slot).flatMap((tag) => this.#data.dishByCode.get(tag.code) ?? [])
  }

  #foods(kind: TagKind, slot: MealName): Food[] {
    return this.#tagged(kind, slot).flatMap((tag) => {
      const component = this.#data.components.get(tag.code)
      return component && hasNutrition(component) ? component : []
    })
  }

  /** Up to count items in seeded random order, preferring unused ones. */
  #sample<T>(items: T[], count: number, used: (item: T) => boolean): T[] {
    const fresh = this.#random.shuffle(items.filter((item) => !used(item)))
    const pool = fresh.length > 0 ? fresh : this.#random.shuffle([...items])
    return pool.slice(0, count)
  }

  planMeal(slot: MealName, targetCalories: number, targetProtein: number): PlannedMeal {
    const stats: Stats = { nodes: 0, pruned: 0, budget_exhausted: false }
    let bestScore = Infinity
    let best: Choice[] | null = null

    // Whole dishes: every serving size of every tagged dish not eaten yet
    // today. The seed picks among those nearly as good as the best, so days
    // vary without settling for a clearly worse dish.
    const tagged = this.#dishes('dish', slot)
    const fresh = tagged.filter((dish) => !this.#usedDishes.has(dish.code))
    const ceiling = targetCalories * calorieOvershootRatio
    const bestPerDish = new Map<string, { score: number; choice: Choice }>()
    for (const dish of fresh.length > 0 ? fresh : tagged) {
      for (const servings of this.#servings()) {
        stats.nodes++
        const choice = this.#dishChoice(dish, servings, 'dish')
        if (choice.calories > ceiling) continue
        const score = scoreMeal(choice, targetCalories, targetProtein)
        const previous = bestPerDish.get(dish.code)
        if (!previous || score < previous.score) bestPerDish.set(dish.code, { score, choice })
      }
    }
    if (bestPerDish.size > 0) {
      const top = Math.min(...[...bestPerDish.values()].map((entry) => entry.score))
      const near = [...bestPerDish.keys()]
        .sort()
        .map((code) => bestPerDish.get(code)!)
        .filter((entry) => entry.score <= top + nearTie * targetCalories)
      const pick = near[this.#random.nextInt(near.length)]!
      bestScore = pick.score
      best = [pick.choice]
    }

    // Cơm phần: Branch & Bound over rice, mains, vegetables and soup,
    // starting from the best whole dish as the incumbent.
    if (this.#tagged('combo', slot).length > 0) {
      const groups = this.#comboGroups(slot, targetCalories)
      const found = groups && this.#branchAndBound(groups, targetCalories, targetProtein, ceiling, bestScore, stats)
      if (found) {
        bestScore = found.score
        best = found.choices
      }
    }

    if (!best) throw new MealPlanUnavailableError(`No Vietnamese meal fits ${slot}.`)
    for (const choice of best) {
      if (choice.kind === 'dish') this.#usedDishes.add(choice.code)
      if (choice.kind === 'main') this.#usedMains.add(choice.code)
    }
    const chosen = best
    const total = (field: keyof Nutrition) => round(chosen.reduce((sum, choice) => sum + choice[field], 0))
    const protein = total('protein')
    return {
      items: chosen.map(toPlanItem),
      target_calo: round(targetCalories),
      target_protein: round(targetProtein),
      calo: total('calories'),
      protein,
      carb: total('carbs'),
      fat: total('fat'),
      protein_difference: round(protein - targetProtein),
      score: round(bestScore, 3),
      search: stats,
    }
  }

  #servings(): readonly number[] {
    switch (this.#goal) {
      // Only light dishes are tagged for cutting, so a larger bowl of cháo
      // still keeps breakfast in budget.
      case 'lose':
        return [0.75, 1, 1.25, 1.5, 2]
      case 'maintain':
        return [0.75, 1, 1.25, 1.5]
      case 'gain':
        return [1, 1.25, 1.5, 2]
    }
  }

  /** People cutting weigh their rice; everyone else counts bowls. */
  #rice(mealCalories: number): Portion[] {
    if (this.#goal === 'lose') {
      const grams = mealCalories <= cutFullMeal ? [100, 150, 200] : [100, 150, 200, 250, 300]
      return grams.map((value) => [value, null])
    }
    const bowls = this.#goal === 'maintain' ? [1, 1.5, 2] : [1, 1.5, 2, 2.5, 3]
    return bowls.map((count) => [count * gramsPerBowlOfRice, count])
  }

  /**
   * Pieces people count (eggs, a chicken leg, a fish steak) come in whole or
   * half units; small or loose ones such as shrimp by weight.
   */
  #mainPortions(main: Food): Portion[] {
    const unit = main.unitGrams
    if (unit === null || unit < 30 || main.unitNameVi === null) {
      const grams = this.#goal === 'gain' ? [80, 100, 150, 200, 250] : [60, 80, 100, 120, 150, 200]
      return grams.map((value) => [value, null])
    }
    const counts = unit < 80 ? [1, 2, 3] : [0.5, 1, 1.5, 2]
    return counts.filter((count) => count * unit <= 300).map((count) => [count * unit, count])
  }

  #comboGroups(slot: MealName, mealCalories: number): Group[] | null {
    const staples = this.#foods('staple', slot)
    const mains = this.#sample(this.#foods('main', slot), 4, (main) => this.#usedMains.has(main.code))
    const sides = this.#foods('side', slot)
    const soups = this.#sample(this.#dishes('soup', slot), 1, () => false)
    if (staples.length === 0 || mains.length === 0 || sides.length === 0) return null

    const mainChoices = mains
      .flatMap((main) => this.#mainPortions(main).map((portion) => [main, portion] as const))
      .map(([main, portion], index) => this.#componentChoice(main, portion, 'main', index))
    const groups = [
      group(staples.flatMap((rice) => this.#rice(mealCalories).map((p) => this.#componentChoice(rice, p, 'staple')))),
      group(mainChoices),
      group(mainChoices, true),
      group(
        sides.flatMap((side) => [80, 120, 150, 200].map((grams) => this.#componentChoice(side, [grams, null], 'side'))),
      ),
    ]
    if (soups.length > 0) {
      groups.push(group(soups.flatMap((soup) => [0.75, 1].map((count) => this.#dishChoice(soup, count, 'soup'))), true))
    }
    return groups
  }

  #branchAndBound(
    groups: Group[],
    targetCalories: number,
    targetProtein: number,
    ceiling: number,
    incumbent: number,
    stats: Stats,
  ): { score: number; choices: Choice[] } | null {
    // Bounds over the groups not chosen yet, from position i to the end.
    const minRest = new Array<number>(groups.length + 1).fill(0)
    const maxRest = [...minRest]
    const proteinRest = [...minRest]
    for (let i = groups.length - 1; i >= 0; i--) {
      minRest[i] = minRest[i + 1]! + groups[i]!.minCalories
      maxRest[i] = maxRest[i + 1]! + groups[i]!.maxCalories
      proteinRest[i] = proteinRest[i + 1]! + groups[i]!.maxProtein
    }
    let bestScore = incumbent
    let best: Choice[] | null = null
    const chosen: Choice[] = []

    const search = (i: number, calories: number, protein: number, carbs: number, fat: number) => {
      if (stats.nodes >= this.#nodeBudget) {
        stats.budget_exhausted = true
        return
      }
      stats.nodes++
      // Lower bound: protein the rest can still add at most, and the closest
      // calorie total the rest can still reach.
      let bound = Math.max(0, targetProtein - protein - proteinRest[i]!) * proteinShortageWeight
      if (this.#calorieBound) {
        const low = calories + minRest[i]!
        const high = Math.min(calories + maxRest[i]!, ceiling)
        bound += targetCalories < low ? low - targetCalories : targetCalories > high ? targetCalories - high : 0
      }
      if (bound >= bestScore) {
        stats.pruned++
        return
      }
      const current = groups[i]
      if (!current) {
        const score = scoreMeal({ calories, protein, carbs, fat }, targetCalories, targetProtein)
        if (score < bestScore) {
          bestScore = score
          best = [...chosen]
        }
        return
      }
      if (current.optional) search(i + 1, calories, protein, carbs, fat)
      for (const option of current.options) {
        if (stats.budget_exhausted) return
        // Two mains must differ, and the second follows the first's order so
        // each pair is visited once.
        if (
          option.kind === 'main' &&
          chosen.some((c) => c.kind === 'main' && (c.code === option.code || c.order >= option.order))
        ) {
          continue
        }
        const next = calories + option.calories
        if (next > ceiling) continue
        chosen.push(option)
        search(i + 1, next, protein + option.protein, carbs + option.carbs, fat + option.fat)
        chosen.pop()
      }
    }
    search(0, 0, 0, 0, 0)
    return best && { score: bestScore, choices: best }
  }

  #componentChoice(component: Food, [grams, units]: Portion, kind: ItemKind, order = 0): Choice {
    const name = nameOf(component, this.#language)
    return {
      code: component.code,
      kind,
      name,
      label:
        units !== null && this.#language === 'vi' && component.unitNameVi !== null
          ? `${this.#count(units)} ${component.unitNameVi} ${name}`
          : `${roundHalfAway(grams)}\u00A0g ${name}`,
      grams,
      calories: (component.kcal * grams) / 100,
      protein: (component.protein * grams) / 100,
      carbs: (component.carbs * grams) / 100,
      fat: (component.fat * grams) / 100,
      detail: '',
      order,
    }
  }

  #dishChoice(dish: VnDish, servings: number, kind: 'dish' | 'soup'): Choice {
    const total = { grams: 0, calories: 0, protein: 0, carbs: 0, fat: 0 }
    const parts: string[] = []
    for (const part of dish.parts) {
      const component = this.#data.components.get(part.component)!
      if (!hasNutrition(component)) continue
      const grams = partGrams(part, component) * servings
      total.grams += grams
      total.calories += (component.kcal * grams) / 100
      total.protein += (component.protein * grams) / 100
      total.carbs += (component.carbs * grams) / 100
      total.fat += (component.fat * grams) / 100
      parts.push(`${roundHalfAway(grams)}\u00A0g ${nameOf(component, this.#language)}`)
    }
    const name = nameOf(dish, this.#language)
    const count = this.#count(servings)
    const label = this.#language === 'vi' ? `${count} suất ${name}` : servings === 1 ? name : `${count} × ${name}`
    return { code: dish.code, kind, name, label, ...total, detail: parts.join(', '), order: 0 }
  }

  #count(value: number): string {
    return this.#language === 'vi' ? String(value).replace('.', ',') : String(value)
  }
}

const toPlanItem = (choice: Choice): PlanItem => ({
  code: choice.code,
  name: choice.name,
  display_name: choice.label,
  food_group: choice.kind,
  portion_g: round(choice.grams, 0),
  serving_calo: round(choice.calories),
  serving_protein: round(choice.protein),
  serving_carb: round(choice.carbs),
  serving_fat: round(choice.fat),
  suggested_prep: choice.detail,
})
