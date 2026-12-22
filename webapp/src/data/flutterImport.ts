import type { SqlJsStatic } from 'sql.js'
import { readBackup } from './backup'
import type { Database } from './database'
import { type AllRows, backupApp, schemaVersion, tableNames, tables } from './schema'

// Brings over the data of the Flutter web build that used to live at the same
// address. It kept a SQLite file in IndexedDB in 4096-byte blocks
// (docs/web_react/SPEC.md, section 6). The old data is only ever read.

const blockSize = 4096
const doneKey = 'macrorunner.flutter_import'

const request = <T>(source: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    source.onsuccess = () => resolve(source.result)
    source.onerror = () => reject(source.error)
  })

/** The old SQLite file, or null when this browser never held one. */
export async function readFlutterFile(): Promise<Uint8Array | null> {
  const db = await new Promise<IDBDatabase | null>((resolve, reject) => {
    const open = indexedDB.open('sqflite_databases', 1)
    // It does not exist: leave no empty database behind.
    open.onupgradeneeded = () => open.transaction!.abort()
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => (open.error?.name === 'AbortError' ? resolve(null) : reject(open.error))
  })
  if (!db) return null
  try {
    if (!db.objectStoreNames.contains('files') || !db.objectStoreNames.contains('blocks')) return null
    const transaction = db.transaction(['files', 'blocks'])
    const files = transaction.objectStore('files')
    const names = files.index('fileName')
    const id = await request(names.getKey('/optifit.db'))
    if (id === undefined) return null
    const { length } = (await request(files.get(id))) as { length: number }
    // A journal left behind means the last write was cut off. Nothing will ever
    // finish it now, so the integrity check below decides on the file as it is.
    const range = IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])
    const store = transaction.objectStore('blocks')
    const [keys, blocks] = await Promise.all([
      request(store.getAllKeys(range)),
      request<(ArrayBuffer | Blob)[]>(store.getAll(range)),
    ])
    const bytes = new Uint8Array(length)
    for (const [i, key] of keys.entries()) {
      const offset = (key as [number, number])[1]
      if (offset >= length) continue
      const block = blocks[i]!
      const data = new Uint8Array(block instanceof Blob ? await block.arrayBuffer() : block)
      bytes.set(data.subarray(0, Math.min(blockSize, length - offset)), offset)
    }
    return bytes
  } finally {
    db.close()
  }
}

/** The rows of the old file, through the same checks as a backup. */
export function readFlutterRows(SQL: SqlJsStatic, file: Uint8Array): AllRows {
  const old = new SQL.Database(file)
  try {
    const value = (sql: string) => old.exec(sql)[0]?.values[0]?.[0]
    if (value('pragma integrity_check') !== 'ok') throw new Error('The old database is damaged.')
    if (value('pragma user_version') !== schemaVersion) throw new Error('The old database has another version.')
    const tables = Object.fromEntries(
      tableNames.map((name) => {
        const [result] = old.exec(`select * from ${name}`)
        return [name, result?.values.map((row) => Object.fromEntries(result.columns.map((c, i) => [c, row[i]]))) ?? []]
      }),
    )
    return readBackup(JSON.stringify({ app: backupApp, schema: schemaVersion, tables }))
  } finally {
    old.close()
  }
}

/**
 * Adds old rows to a database already in use, after an earlier try failed.
 * What the person wrote since then wins: the profile, and any day or name
 * that is on both sides.
 */
export function mergeRows(draft: AllRows, old: AllRows): void {
  for (const name of tableNames) {
    const rows = draft[name] as unknown as Record<string, unknown>[]
    const added = old[name] as unknown as Record<string, unknown>[]
    const { key, unique } = tables[name]
    if (name === 'user_profile') {
      if (rows.length === 0) rows.push(...added)
      continue
    }
    const by = unique ?? (key === 'id' ? null : key)
    const taken = new Set(by ? rows.map((row) => row[by]) : [])
    // Into an empty table the old ids stay, so that saved plans keep theirs.
    let id = rows.reduce((max, row) => Math.max(max, Number(row['id'])), 0)
    const renumber = key === 'id' && rows.length > 0
    for (const row of added) {
      if (by && taken.has(row[by])) continue
      rows.push(renumber ? { ...row, id: ++id } : row)
    }
  }
}

export type ImportResult = 'nothing' | 'imported' | 'failed'

/** The new database holds what the person wants: nothing old is added to it any more. */
export function endFlutterImport(options: { andDelete?: boolean } = {}): void {
  try {
    localStorage.setItem(doneKey, 'ended')
    if (options.andDelete) indexedDB.deleteDatabase('sqflite_databases')
  } catch (error) {
    console.error(error)
  }
}

/**
 * Runs once, on the first visit. Never replaces data already in the new
 * database. After a failure it tries again on the next visit, and then adds
 * the old rows to what was written meanwhile.
 */
export const importFlutterData = (database: Database, loadSql: () => Promise<SqlJsStatic>): Promise<ImportResult> =>
  // Two tabs opened together must not both add the rows.
  globalThis.navigator?.locks
    ? navigator.locks.request('macrorunner.import', () => importOnce(database, loadSql))
    : importOnce(database, loadSql)

async function importOnce(database: Database, loadSql: () => Promise<SqlJsStatic>): Promise<ImportResult> {
  try {
    if (localStorage.getItem(doneKey)) return 'nothing'
    const file = await readFlutterFile()
    let result: ImportResult = 'nothing'
    if (file && file.length > 0) {
      const rows = readFlutterRows(await loadSql(), file)
      if (tableNames.some((name) => rows[name].length > 0)) {
        await database.change(tableNames, (draft) => mergeRows(draft, rows))
        result = 'imported'
      }
    }
    localStorage.setItem(doneKey, result)
    return result
  } catch (error) {
    console.error('Old data not imported:', error)
    return 'failed'
  }
}
