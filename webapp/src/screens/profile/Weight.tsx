import { useMemo, useState } from 'react'
import { formatDay, formatNumber, formatShortDay, formatSigned, formatWeekday, inputNumber, parseDecimal, withUnit } from '../../app/format'
import { database, keepStorage } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { deleteWeight, saveWeight, weighIns } from '../../data/diary'
import type { AllRows } from '../../data/schema'
import type { WeighIn } from '../../engine/dailyHabits'
import { addDays, type DayKey, isDayKey } from '../../engine/days'
import { Button, Choice, IconButton, TextField } from '../../ui/controls'
import { TrendChart } from '../../ui/figures'
import { DeleteIcon, EditIcon } from '../../ui/icons'
import { Explain, notify, Sheet } from '../../ui/overlays'
import { looksLikeSlip, weightLimits } from './form'
import styles from './profile.module.css'
import { words } from './text'

const few = 5
const kilos = (value: number) => withUnit(formatNumber(value, 1), 'kg')

/** "-1,0 kg", or null when it rounds to nothing. */
const moved = (change: number) => (Math.abs(change) < 0.05 ? null : withUnit(formatSigned(change, 1), 'kg'))

function failed(error: unknown) {
  console.error(error)
  notify(textNow(words).failed, { bad: true })
}

/** Writes one day, or empties it, and offers the way back. */
async function change(day: DayKey, kg: number | null, onChanged: () => void) {
  const before = database().rows.weight_history.find((row) => row.recorded_date === day)
  const put = async (value: number | null) => {
    const row = database().rows.weight_history.find((entry) => entry.recorded_date === day)
    if (value !== null) await saveWeight(database(), value, day)
    else if (row) await deleteWeight(database(), row.id)
    onChanged()
  }
  await put(kg)
  const t = textNow(words)
  notify(kg === null ? t.weightDeleted(formatDay(day)) : t.weightSaved(kilos(kg), formatDay(day)), {
    action: { label: t.undo, run: () => void put(before?.weight_kg ?? null).catch(failed) },
  })
}

export function Weight({
  rows,
  today,
  hasProfile,
  onChanged,
}: {
  rows: Readonly<AllRows>
  today: DayKey
  hasProfile: boolean
  /** The profile's weight followed; a typed one is out of date. */
  onChanged: () => void
}) {
  const t = useText(words)
  const weights = useMemo(() => weighIns(rows), [rows])
  const [all, setAll] = useState(false)
  const [editing, setEditing] = useState<WeighIn | 'new' | null>(null)
  const [latest] = weights
  const first = weights.at(-1)
  return (
    <section className={`band ${styles.weight}`} aria-label={t.weight}>
      <h2 className="band-title">
        {t.weight}
        <Explain title={t.weight}>
          <p>{t.weightNote}</p>
          <p>{t.weightChartNote}</p>
        </Explain>
      </h2>
      <div className={styles.weightTop}>
        {latest ? (
          <div>
            <strong className="big">{kilos(latest.kg)}</strong>
            <p className="dim">
              {weights.length > 1
                ? t.change(moved(latest.kg - first!.kg) ?? t.unchanged, formatShortDay(first!.day), formatShortDay(latest.day))
                : t.oneWeight(formatShortDay(latest.day))}
            </p>
          </div>
        ) : (
          <p className="dim">{hasProfile ? t.noWeights : t.needProfile}</p>
        )}
        <Button disabled={!hasProfile} onClick={() => setEditing('new')}>
          {t.logWeight}
        </Button>
      </div>
      {weights.length > 1 && (
        <TrendChart
          points={weights.toReversed().map(({ day, kg }) => ({ day, value: kg }))}
          minPad={0.5}
          format={(value) => formatNumber(value, 1)}
          label={t.chart(weights.length, formatDay(first!.day), kilos(first!.kg), formatDay(latest!.day), kilos(latest!.kg))}
        />
      )}
      {weights.length > 0 && (
        <ul className={styles.entries}>
          {(all ? weights : weights.slice(0, few)).map((entry, index) => {
            const older = weights[index + 1]
            return (
              <li key={entry.id}>
                <span className="dim">{formatDay(entry.day)}</span>
                <b>{kilos(entry.kg)}</b>
                <small>{older && formatSigned(entry.kg - older.kg, 1)}</small>
                <IconButton label={t.editDay(formatDay(entry.day))} onClick={() => setEditing(entry)}>
                  <EditIcon />
                </IconButton>
                <IconButton
                  label={t.deleteDay(formatDay(entry.day))}
                  onClick={() => void change(entry.day, null, onChanged).catch(failed)}
                >
                  <DeleteIcon />
                </IconButton>
              </li>
            )
          })}
        </ul>
      )}
      {weights.length > few && (
        <Button look="text" className={styles.all} onClick={() => setAll(!all)}>
          {all ? t.showFewer : t.showAll(weights.length)}
        </Button>
      )}
      {editing && (
        <WeightSheet
          entry={editing === 'new' ? null : editing}
          weights={weights}
          today={today}
          onChanged={onChanged}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

function WeightSheet({
  entry,
  weights,
  today,
  onChanged,
  onClose,
}: {
  entry: WeighIn | null
  weights: readonly WeighIn[]
  today: DayKey
  onChanged: () => void
  onClose: () => void
}) {
  const t = useText(words)
  const [text, setText] = useState(() => inputNumber(entry?.kg ?? weights[0]?.kg ?? 0) || '')
  const [when, setWhen] = useState<'today' | 'yesterday' | 'other'>('today')
  const [other, setOther] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  const kg = parseDecimal(text)
  const ok = kg !== null && weightLimits.ok(kg)
  const day = entry ? entry.day : when === 'today' ? today : when === 'yesterday' ? addDays(today, -1) : other
  const dayError = !isDayKey(day) || day < '1900-01-01' ? t.badDay : day > today ? t.futureDay : null
  const there = entry ? undefined : weights.find((weight) => weight.day === day)
  // Against the weigh-in just before that day, or the first one after it.
  const near = weights.find((weight) => weight.day < day) ?? weights.findLast((weight) => weight.day > day)
  const slip = kg !== null && looksLikeSlip(kg, near?.kg)

  const save = async () => {
    setTried(true)
    if (!ok || dayError) return
    setBusy(true)
    try {
      await change(day, kg, onChanged)
      keepStorage()
      onClose()
    } catch (error) {
      failed(error)
      setBusy(false)
    }
  }
  return (
    <Sheet
      title={entry ? t.editWeight : t.logWeight}
      onClose={onClose}
      foot={
        <Button look="main" wide type="submit" form="weigh-in" busy={busy}>
          {t.save}
        </Button>
      }
    >
      <form
        id="weigh-in"
        className={styles.weighIn}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <div className={styles.scale}>
          <input
            aria-label={`${t.weight} (kg)`}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            autoFocus
            value={text}
            aria-invalid={tried && !ok}
            aria-describedby="weigh-in-note"
            onChange={(event) => setText(event.target.value)}
            onFocus={(event) => event.target.select()}
          />
          <span>kg</span>
        </div>
        <p id="weigh-in-note" role="status" className={tried && !ok ? 'field-error' : 'field-note'}>
          {tried && !ok ? t.badWeight : slip ? t.slip(kilos(near!.kg)) : there ? t.replaces(kilos(there.kg)) : ''}
        </p>
        {entry ? (
          <p>
            {formatWeekday(entry.day)}, {formatDay(entry.day)}
          </p>
        ) : (
          <>
            <Choice
              label={t.weighDay}
              value={when}
              options={[
                { value: 'today', label: t.today },
                { value: 'yesterday', label: t.yesterday },
                { value: 'other', label: t.otherDay },
              ]}
              onChange={setWhen}
            />
            {when === 'other' ? (
              <TextField
                label={t.weighDay}
                type="date"
                min="1900-01-01"
                max={today}
                value={other}
                onChange={setOther}
                error={dayError && (tried || other !== '') ? dayError : null}
                note={dayError ? undefined : `${formatWeekday(day)}, ${formatDay(day)}`}
              />
            ) : (
              <p className="dim">
                {formatWeekday(day)}, {formatDay(day)}
              </p>
            )}
          </>
        )}
      </form>
    </Sheet>
  )
}
