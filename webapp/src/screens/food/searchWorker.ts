import type { VnFoodData } from '../../engine/vnFood'
import { FoodIndex } from '../../food/foodIndex'
import { type FoodTables, parseFoods } from '../../food/foods'
import { FoodSearch } from './search'

export type SearchRequest =
  | { kind: 'open'; id: number; tables: FoodTables; vn: VnFoodData }
  | { kind: 'search'; id: number; text: string }
  | { kind: 'browse'; id: number; category: string }
  | { kind: 'counts'; id: number }
export type SearchAnswer = { id: number; value: unknown } | { id: number; error: string }

let foods: FoodSearch | undefined

function answer(request: SearchRequest): unknown {
  if (request.kind === 'open') {
    foods = new FoodSearch(new FoodIndex(parseFoods(request.tables, request.vn)), request.vn)
    return null
  }
  if (!foods) throw new Error('The food list is not open yet')
  if (request.kind === 'search') return foods.search(request.text)
  return request.kind === 'browse' ? foods.browse(request.category) : foods.counts()
}

addEventListener('message', ({ data }: MessageEvent<SearchRequest>) => {
  let reply: SearchAnswer
  try {
    reply = { id: data.id, value: answer(data) }
  } catch (error) {
    reply = { id: data.id, error: String(error) }
  }
  postMessage(reply)
})
