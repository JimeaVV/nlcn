import type { DayKey } from '../engine/days'
import type { Database } from './database'
import { type AllRows, backupApp, emptyRows, schemaVersion, type TableName, tableNames, tables, timestamp } from './schema'

/** A file that is not a backup, or one whose rows do not fit the tables. */
export class BackupError extends Error {}

export interface Backup {
  app: typeof backupApp
  schema: number
  exported_at: string
  tables: AllRows
}

export const backupFileName = (day: DayKey) => `optifit_backup_${day}.json`

export const createBackup = (database: Database): Backup => ({
  app: backupApp,
  schema: schemaVersion,
  exported_at: timestamp(),
  tables: database.rows,
})

export const backupText = (backup: Backup) => JSON.stringify(backup, null, 1)

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new BackupError(message)
}

/** The rows of a backup file, checked as SQLite checks them on Android. */
export function readBackup(text: string): AllRows {
  let backup: unknown
  try {
    backup = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new BackupError('Not JSON.')
  }
  check(isObject(backup) && backup['app'] === backupApp, 'Not a backup of this app.')
  const schema = backup['schema']
  check(Number.isInteger(schema) && (schema as number) >= 1 && (schema as number) <= schemaVersion, 'Unknown version.')
  const source = backup['tables']
  check(isObject(source), 'No tables.')
  for (const name of Object.keys(source)) check(tableNames.includes(name as TableName), `Unknown table ${name}.`)
  const rows = emptyRows()
  for (const name of tableNames) {
    const list = source[name] ?? []
    check(Array.isArray(list), `Invalid rows in ${name}.`)
    rows[name] = readRows(name, list) as never
  }
  return rows
}

function readRows(name: TableName, list: unknown[]): object[] {
  const { key, unique, columns } = tables[name]
  let lastId = 0
  for (const row of list) if (isObject(row) && Number.isInteger(row['id'])) lastId = Math.max(lastId, row['id'] as number)
  const seen = [key, ...(unique ? [unique] : [])].map((column) => ({ column, values: new Set<unknown>() }))
  return list.map((source) => {
    check(isObject(source), `Invalid row in ${name}.`)
    for (const column of Object.keys(source)) check(column in columns, `Unknown column ${name}.${column}.`)
    const row: Record<string, unknown> = {}
    for (const [column, { type, nullable, default: fallback }] of Object.entries(columns)) {
      let value = source[column]
      if (value === undefined) value = fallback ?? null
      if (value === null && column === 'id') value = ++lastId
      const fits =
        value === null
          ? nullable === true
          : type === 'text'
            ? typeof value === 'string'
            : typeof value === 'number' && Number.isFinite(value) && (type === 'real' || Number.isInteger(value))
      check(fits, `Invalid value in ${name}.${column}.`)
      row[column] = value
    }
    for (const { column, values } of seen) {
      check(!values.has(row[column]), `Repeated ${name}.${column}.`)
      values.add(row[column])
    }
    return row
  })
}

/** Replaces all data, in one transaction. */
export const restoreRows = (database: Database, rows: AllRows) =>
  database.change(tableNames, (draft) => void Object.assign(draft, rows))
