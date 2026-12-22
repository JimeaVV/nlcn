import { useEffect, useState, useSyncExternalStore } from 'react'
import { BrowserStorage, Database, MemoryStorage } from '../data/database'
import { importFlutterData, type ImportResult } from '../data/flutterImport'
import type { AllRows } from '../data/schema'
import { type DayKey, dayKey } from '../engine/days'

let current: Database | undefined

export interface Opened {
  /** False when the browser refuses storage: everything is lost on closing. */
  lasting: boolean
  imported: ImportResult
}

/** Opens the user's data; call once, before the first render. */
export async function openStore(): Promise<Opened> {
  try {
    current = await Database.open(new BrowserStorage(), 'macrorunner')
  } catch (error) {
    console.error('Browser storage refused:', error)
    current = await Database.open(new MemoryStorage())
    return { lasting: false, imported: 'nothing' }
  }
  const imported = await importFlutterData(current, async () => {
    const [{ default: init }, { default: wasm }] = await Promise.all([import('sql.js'), import('sql.js/dist/sql-wasm.wasm?url')])
    return init({ locateFile: () => wasm })
  })
  return { lasting: true, imported }
}

/** For writing (src/data/diary.ts); components read with useRows. */
export function database(): Database {
  if (!current) throw new Error('The store is not open yet')
  return current
}

/** Every row of the user's data; the component renders again after any change. */
export const useRows = (): Readonly<AllRows> => useSyncExternalStore(database().subscribe, () => database().rows)

/**
 * Asks the browser not to clear the data when space runs low. Worth asking
 * only once there is something to lose.
 */
export const keepStorage = () => void navigator.storage?.persist?.().catch(() => false)

/** Today as a local day; changes at midnight and when the app comes back to the front. */
export function useToday(): DayKey {
  const [today, setToday] = useState(() => dayKey(new Date()))
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()))
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    check()
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
