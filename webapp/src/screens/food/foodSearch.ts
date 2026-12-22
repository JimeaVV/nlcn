import { useEffect, useState } from 'react'
import { loadVnFood, once } from '../../app/foodData'
import { loadFoodIndex } from '../../food'
import type { FoundFood, SearchResult } from './search'
import type { SearchAnswer, SearchRequest } from './searchWorker'

// The food list and its index live in a worker: building the index takes a
// slow phone more than half a second, and typing must not wait for it.

interface Foods {
  search(text: string): Promise<SearchResult>
  browse(category: string): Promise<FoundFood[]>
  counts(): Promise<Record<string, number>>
}

type Question<T = SearchRequest> = T extends SearchRequest ? Omit<T, 'id'> : never

async function openInWorker(): Promise<Foods> {
  const worker = new Worker(new URL('./searchWorker.ts', import.meta.url), { type: 'module' })
  const waiting = new Map<number, { resolve: (value: never) => void; reject: (error: Error) => void }>()
  let count = 0
  const ask = <T>(question: Question) =>
    new Promise<T>((resolve, reject) => {
      waiting.set(++count, { resolve, reject })
      worker.postMessage({ ...question, id: count })
    })
  worker.onmessage = ({ data }: MessageEvent<SearchAnswer>) => {
    const asked = waiting.get(data.id)
    waiting.delete(data.id)
    if ('error' in data) asked?.reject(new Error(data.error))
    else asked?.resolve(data.value as never)
  }
  worker.onerror = (event) => {
    for (const asked of waiting.values()) asked.reject(new Error(event.message || 'The search worker stopped'))
    waiting.clear()
  }
  try {
    const [vn, foods, dishes] = await Promise.all([
      loadVnFood(),
      import('../../../../assets/data/foods/foods.csv?raw'),
      import('../../../../assets/data/foods/dishes.csv?raw'),
    ])
    await ask({ kind: 'open', tables: { foods: foods.default, dishes: dishes.default }, vn })
  } catch (error) {
    worker.terminate()
    throw error
  }
  return {
    search: (text) => ask({ kind: 'search', text }),
    browse: (category) => ask({ kind: 'browse', category }),
    counts: () => ask({ kind: 'counts' }),
  }
}

/** The same answers on the page's own thread, for browsers that refuse workers. */
async function openHere(): Promise<Foods> {
  const vn = await loadVnFood()
  const [{ FoodSearch }, index] = await Promise.all([import('./search'), loadFoodIndex(vn)])
  const foods = new FoodSearch(index, vn)
  return {
    search: async (text) => foods.search(text),
    browse: async (category) => foods.browse(category),
    counts: async () => foods.counts(),
  }
}

export const openFoods = once(() =>
  openInWorker().catch((error: unknown) => {
    console.warn('Searching without a worker:', error)
    return openHere()
  }),
)

/** Starts the download early, when someone is about to add food. */
export const warmFoods = () => void openFoods().catch(() => {})

export type Asked<T> = { state: 'loading' } | { state: 'failed'; retry: () => void } | { state: 'ready'; value: T; for: string }

/** The answer for [key]; while a new one is on its way the last one stays, so nothing flickers. */
function useAsked<T>(key: string, ask: (foods: Foods) => Promise<T>): Asked<T> {
  const [attempt, setAttempt] = useState(0)
  const [asked, setAsked] = useState<Asked<T>>({ state: 'loading' })
  useEffect(() => {
    if (key === '') return
    let stale = false
    openFoods()
      .then(ask)
      .then(
        (value) => stale || setAsked({ state: 'ready', value, for: key }),
        (error: unknown) => {
          console.error(error)
          if (!stale) setAsked({ state: 'failed', retry: () => setAttempt((n) => n + 1) })
        },
      )
    return () => {
      stale = true
    }
    // `ask` only depends on the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])
  return asked
}

export const useFoodSearch = (text: string) => useAsked(text.trim(), (foods) => foods.search(text))
export const useShelf = (category: string) => useAsked(category, (foods) => foods.browse(category))
export const useCounts = () => useAsked('all', (foods) => foods.counts())
