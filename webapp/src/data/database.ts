import { type AllRows, emptyRows, type TableName, tableNames, tables } from './schema'

/** Rows of the named tables, changed in place by a transaction's callback. */
export type Draft<Name extends TableName> = Pick<AllRows, Name>

/** Where rows are kept. Everything inside run() is one transaction. */
export interface Storage {
  load(): Promise<AllRows>
  /** Runs change on fresh rows and saves them; nothing is saved if it throws. */
  run<Name extends TableName, T>(names: readonly Name[], change: (draft: Draft<Name>) => T): Promise<{ rows: Draft<Name>; result: T }>
}

const copy = <T>(rows: readonly T[]) => rows.map((row) => ({ ...row }))

/** For tests, and for browsers that refuse storage (some private windows). */
export class MemoryStorage implements Storage {
  #rows = emptyRows()

  async load() {
    return this.#rows
  }

  async run<Name extends TableName, T>(names: readonly Name[], change: (draft: Draft<Name>) => T) {
    const rows = Object.fromEntries(names.map((name) => [name, copy<object>(this.#rows[name])])) as unknown as Draft<Name>
    const result = change(rows)
    this.#rows = { ...this.#rows, ...rows }
    return { rows, result }
  }
}

const request = <T>(source: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    source.onsuccess = () => resolve(source.result)
    source.onerror = () => reject(source.error)
  })

const finished = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new DOMException('Aborted', 'AbortError'))
  })

export class BrowserStorage implements Storage {
  #open: Promise<IDBDatabase> | null = null

  constructor(private readonly name = 'macrorunner') {}

  #connect(): Promise<IDBDatabase> {
    if (this.#open) return this.#open
    const open = indexedDB.open(this.name, 1)
    open.onupgradeneeded = () => {
      for (const table of tableNames) open.result.createObjectStore(table, { keyPath: tables[table].key })
    }
    const lost = () => {
      if (this.#open === connected) this.#open = null
    }
    const connected = request(open).then((db) => {
      // Another tab with a newer version must not wait for this one.
      db.onversionchange = () => {
        db.close()
        lost()
      }
      // Phones cut the connection of a page they put to sleep.
      db.onclose = lost
      return db
    })
    connected.catch(lost)
    this.#open = connected
    return connected
  }

  async #transaction(names: readonly TableName[], mode: IDBTransactionMode, options?: IDBTransactionOptions) {
    try {
      return (await this.#connect()).transaction(names, mode, options)
    } catch (error) {
      // The connection went away without a word: once more with a new one.
      if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') throw error
      this.#open = null
      return (await this.#connect()).transaction(names, mode, options)
    }
  }

  async load() {
    const transaction = await this.#transaction(tableNames, 'readonly')
    const lists = await Promise.all(tableNames.map((name) => request(transaction.objectStore(name).getAll())))
    return Object.fromEntries(tableNames.map((name, i) => [name, lists[i]])) as unknown as AllRows
  }

  async run<Name extends TableName, T>(names: readonly Name[], change: (draft: Draft<Name>) => T) {
    const transaction = await this.#transaction(names, 'readwrite', { durability: 'strict' })
    const done = finished(transaction)
    try {
      const before = await Promise.all(names.map((name) => request<object[]>(transaction.objectStore(name).getAll())))
      const rows = Object.fromEntries(names.map((name, i) => [name, copy(before[i]!)])) as unknown as Draft<Name>
      const result = change(rows)
      names.forEach((name, i) => this.#save(transaction.objectStore(name), before[i]!, rows[name]))
      await done
      return { rows, result }
    } catch (error) {
      done.catch(() => {})
      try {
        transaction.abort()
      } catch {
        // Already over.
      }
      throw error
    }
  }

  /** Writes only the rows that differ. */
  #save(store: IDBObjectStore, before: object[], after: object[]) {
    const keyOf = (row: object) => (row as Record<string, IDBValidKey>)[store.keyPath as string]!
    const old = new Map(before.map((row) => [keyOf(row), JSON.stringify(row)]))
    for (const row of after) {
      const key = keyOf(row)
      if (old.get(key) !== JSON.stringify(row)) store.put(row)
      old.delete(key)
    }
    for (const key of old.keys()) store.delete(key)
  }
}

/**
 * All rows in memory for the interface, backed by a Storage. The user's data
 * is a few thousand small rows, so screens read it directly.
 */
export class Database {
  readonly #storage: Storage
  readonly #listeners = new Set<() => void>()
  readonly #channel: BroadcastChannel | null
  #rows: AllRows
  #queue: Promise<unknown> = Promise.resolve()

  private constructor(storage: Storage, rows: AllRows, channel: BroadcastChannel | null) {
    this.#storage = storage
    this.#rows = rows
    this.#channel = channel
    if (channel) channel.onmessage = () => void this.#inTurn(async () => this.#show(await this.#storage.load()))
  }

  static async open(storage: Storage, channelName?: string): Promise<Database> {
    const channel = channelName && 'BroadcastChannel' in globalThis ? new BroadcastChannel(channelName) : null
    return new Database(storage, await storage.load(), channel)
  }

  /** The current rows; a new object after every change, never changed in place. */
  get rows(): Readonly<AllRows> {
    return this.#rows
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  /** One transaction over the named tables; all of it is saved, or none. */
  change<Name extends TableName, T>(names: readonly Name[], change: (draft: Draft<Name>) => T): Promise<T> {
    return this.#inTurn(async () => {
      const { rows, result } = await this.#storage.run(names, change)
      this.#show({ ...this.#rows, ...rows })
      this.#channel?.postMessage('changed')
      return result
    })
  }

  close() {
    this.#channel?.close()
  }

  #show(rows: AllRows) {
    this.#rows = rows
    for (const listener of this.#listeners) listener()
  }

  /** One at a time, so memory follows storage in the same order. */
  #inTurn<T>(task: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(task)
    this.#queue = run.catch(() => {})
    return run
  }
}
