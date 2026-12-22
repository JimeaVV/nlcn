import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { formatDay, formatNumber, formatTimestamp } from '../../app/format'
import { database, useRows, useToday } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { backupFileName, backupText, createBackup, restoreRows } from '../../data/backup'
import { clearHistory } from '../../data/diary'
import { type AllRows, emptyRows, type TableName } from '../../data/schema'
import { type DayKey, dayKey, isDayKey } from '../../engine/days'
import { Button } from '../../ui/controls'
import { CheckIcon } from '../../ui/icons'
import { ConfirmDialog, Dialog, notify, Sheet } from '../../ui/overlays'
import { clearDraft } from '../profile/draft'
import { daysCovered, FileError, type FileProblem, isEmpty, maxFileBytes, type Preview, previewBackup } from './backupFile'
import styles from './settings.module.css'
import { words } from './text'

const lastKey = 'macrorunner.last_backup'
/** In the order people care about them. */
const shownTables: TableName[] = [
  'user_profile', 'food_log', 'weight_history', 'water_log', 'favorite_food', 'meal_plan_history', 'workout_plan_history', 'workout_logs',
] // prettier-ignore

function readLast(): DayKey | null {
  try {
    const day = localStorage.getItem(lastKey)
    return isDayKey(day) ? day : null
  } catch {
    return null
  }
}

/** Hands the file to the share sheet on phones that take it, else downloads it. Null when the person backs out. */
async function exportBackup(): Promise<string | null> {
  const day = dayKey(new Date())
  const name = backupFileName(day)
  const file = new File([backupText(createBackup(database()))], name, { type: 'application/json' })
  let shared = false
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      shared = true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return null
    }
  }
  if (!shared) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  }
  try {
    localStorage.setItem(lastKey, day)
  } catch {
    // The date is only a reminder.
  }
  return name
}

type Open = { preview: Preview } | { problem: FileProblem } | 'training' | 'all' | null

export function Data() {
  const t = useText(words)
  const rows = useRows()
  const today = useToday()
  const picker = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState(readLast)
  const [open, setOpen] = useState<Open>(null)
  const empty = isEmpty(rows)

  const save = async () => {
    try {
      const name = await exportBackup()
      if (name) setLast(readLast())
      return name
    } catch (error) {
      console.error(error)
      notify(textNow(words).exportFailed, { bad: true })
      return null
    }
  }
  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    try {
      if (file.size > maxFileBytes) throw new FileError('big')
      setOpen({ preview: previewBackup(await file.text(), today) })
    } catch (error) {
      setOpen({ problem: error instanceof FileError ? error.problem : 'damaged' })
    } finally {
      // So that the same file can be picked again.
      input.value = ''
    }
  }
  const pick = () => picker.current!.click()
  const held = shownTables.filter((name) => rows[name].length > 0 && name !== 'user_profile')
  const backupFirst = !empty && <BackupFirst save={save} />
  const training = rows.meal_plan_history.length + rows.workout_plan_history.length + rows.workout_logs.length

  return (
    <section className="band" aria-label={t.data}>
      <h2 className="band-title">{t.data}</h2>
      <p className={styles.lead}>{t.lives}</p>
      {empty ? (
        <p className={styles.under}>{t.nothing}</p>
      ) : (
        <dl className={styles.held} aria-label={t.holding}>
          {held.map((name) => (
            <div key={name}>
              <dt>{t.tables[name]}</dt>
              <dd>{formatNumber(rows[name].length)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className={styles.pair}>
        <Button
          look="main"
          disabled={empty}
          onClick={async () => {
            const name = await save()
            if (name) notify(textNow(words).exported(name))
          }}
        >
          {t.export}
        </Button>
        <Button onClick={pick}>{t.restore}</Button>
      </div>
      {/* No file type: some phones do not know .json and would grey the backup out. */}
      <input ref={picker} type="file" hidden onChange={(event) => void read(event)} />
      <p className={styles.under}>{last ? t.lastBackup(formatDay(last)) : !empty && t.noBackup}</p>
      <Keep />
      <div className={styles.dangers}>
        <Button look="text" disabled={training === 0} onClick={() => setOpen('training')}>
          {t.clearTraining}
        </Button>
        <Button look="text" className={styles.danger} disabled={empty} onClick={() => setOpen('all')}>
          {t.clearAll}
        </Button>
      </div>

      {open !== null && typeof open === 'object' && 'problem' in open && (
        <Dialog
          title={t.problemTitle}
          danger
          onClose={() => setOpen(null)}
          actions={
            <>
              <Button onClick={() => setOpen(null)}>{t.ok}</Button>
              <Button look="main" onClick={pick}>
                {t.otherFile}
              </Button>
            </>
          }
        >
          <p>{t.problems[open.problem]}</p>
        </Dialog>
      )}
      {open !== null && typeof open === 'object' && 'preview' in open && (
        <Restore preview={open.preview} rows={rows} backupFirst={backupFirst} onClose={() => setOpen(null)} />
      )}
      {open === 'training' && (
        <ConfirmDialog
          title={`${t.clearTraining}?`}
          confirm={t.clearTrainingYes}
          onConfirm={async () => {
            await clearHistory(database())
            notify(textNow(words).trainingCleared)
          }}
          onClose={() => setOpen(null)}
        >
          <p>{t.clearTrainingBody(rows.meal_plan_history.length, rows.workout_plan_history.length, rows.workout_logs.length)}</p>
        </ConfirmDialog>
      )}
      {open === 'all' && (
        <ConfirmDialog title={t.clearAllTitle} confirm={t.clearAllYes} onConfirm={deleteAll} onClose={() => setOpen(null)}>
          <p>{t.clearAllBody}</p>
          <p className="dim">{t.clearAllKeeps}</p>
          {backupFirst}
        </ConfirmDialog>
      )}
    </section>
  )
}

/** Inside a question; it answers in place, because a notice would cover the question. */
function BackupFirst({ save }: { save: () => Promise<string | null> }) {
  const t = useText(words)
  const [done, setDone] = useState(false)
  return (
    <Button wide onClick={async () => setDone((await save()) !== null)}>
      {done && <CheckIcon />}
      {done ? t.backedUp : t.backupFirst}
    </Button>
  )
}

async function deleteAll() {
  await restoreRows(database(), emptyRows())
  clearDraft()
  try {
    // The Flutter build's copy, once it has been brought over (flutterImport.ts).
    if (localStorage.getItem('macrorunner.flutter_import')) indexedDB.deleteDatabase('sqflite_databases')
  } catch (error) {
    console.error(error)
  }
  notify(textNow(words).allCleared)
}

/** What the file holds next to what is here, before anything changes. */
function Restore({
  preview: { rows: file, exportedAt, skipped },
  rows,
  backupFirst,
  onClose,
}: {
  preview: Preview
  rows: Readonly<AllRows>
  backupFirst: ReactNode
  onClose: () => void
}) {
  const t = useText(words)
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const empty = isEmpty(rows)
  const nothing = isEmpty(file)
  const covered = daysCovered(file)
  const lost = shownTables.filter((name) => skipped[name])
  const restore = async () => {
    await restoreRows(database(), file)
    clearDraft()
    notify(textNow(words).restored)
  }
  const value = (name: TableName, from: Readonly<AllRows>) =>
    name === 'user_profile' ? (from[name].length > 0 ? t.yes : t.no) : formatNumber(from[name].length)
  return (
    <>
      <Sheet
        title={t.previewTitle}
        onClose={onClose}
        foot={
          <Button
            look="main"
            wide
            busy={busy}
            disabled={nothing}
            onClick={async () => {
              if (!empty) return setSure(true)
              setBusy(true)
              try {
                await restore()
                onClose()
              } catch (error) {
                console.error(error)
                notify(textNow(words).failed, { bad: true })
                setBusy(false)
              }
            }}
          >
            {t.replace}
          </Button>
        }
      >
        {exportedAt && <p>{t.madeOn(formatTimestamp(exportedAt))}</p>}
        <p className="dim">{nothing ? t.emptyFile : covered && t.covers(formatDay(covered.from), formatDay(covered.to))}</p>
        <table className={styles.compare}>
          <thead>
            <tr>
              <td />
              <th scope="col">{t.inFile}</th>
              <th scope="col">{t.here}</th>
            </tr>
          </thead>
          <tbody>
            {shownTables.map((name) => (
              <tr key={name}>
                <th scope="row">{t.tables[name]}</th>
                <td>{value(name, file)}</td>
                <td>{value(name, rows)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lost.length > 0 && (
          <p className={styles.aside}>
            {t.skipped(
              lost.reduce((sum, name) => sum + skipped[name]!, 0),
              lost.map((name) => t.tables[name].toLowerCase()).join(', '),
            )}
          </p>
        )}
        {!empty && !nothing && <p className={styles.under}>{t.replaceWarning}</p>}
      </Sheet>
      {sure && (
        <ConfirmDialog
          title={t.replaceTitle}
          confirm={t.replaceYes}
          onConfirm={async () => {
            await restore()
            onClose()
          }}
          onClose={() => setSure(false)}
        >
          <p>{t.replaceBody}</p>
          {backupFirst}
        </ConfirmDialog>
      )}
    </>
  )
}

/** Whether the browser may clear the data by itself when the disk is full. */
function Keep() {
  const t = useText(words)
  const [kept, setKept] = useState<boolean | null>(null)
  const [refused, setRefused] = useState(false)
  useEffect(() => {
    navigator.storage?.persisted?.().then(setKept, () => {})
  }, [])
  if (kept === null) return null
  const ask = async () => {
    const answer = await navigator.storage.persist().catch(() => false)
    setKept(answer)
    setRefused(!answer)
  }
  return (
    <div className={styles.line}>
      <p>
        <b>{t.keep}</b>
        <small role="status">{kept ? t.keepYes : refused ? t.keepNo : t.keepAsk}</small>
      </p>
      {!kept && !refused && <Button onClick={() => void ask()}>{t.keepButton}</Button>}
    </div>
  )
}
