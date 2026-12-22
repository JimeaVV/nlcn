import { type CSSProperties, useState } from 'react'
import { loadVnFood } from '../../app/foodData'
import { formatNumber, grams, kcal } from '../../app/format'
import { useLanguage } from '../../app/preferences'
import { useText } from '../../app/text'
import { dayOrder, mealAt } from '../../data/meals'
import type { FoodValues, MealSlot } from '../../data/schema'
import { dayKey } from '../../engine/days'
import type { FoodVariant } from '../../engine/foodVariant'
import { sumTotals, type Totals } from '../../engine/macroSplit'
import { nameOf, type VnFoodData } from '../../engine/vnFood'
import { amountInGrams, type FoodEntry } from '../../food'
import { Slices } from '../../slices'
import { Button, Choice, IconButton, Note } from '../../ui/controls'
import { BackIcon, DownIcon, MinusIcon, NextIcon, PlusIcon } from '../../ui/icons'
import { Dialog, notify } from '../../ui/overlays'
import food from '../food/food.module.css'
import { failed, logFoods } from '../food/log'
import { ManualSheet } from '../food/Manual'
import { FoodPicker, VariantPicker } from '../food/pickers'
import { countsOf, foodRow } from '../food/portions'
import { names, servingName } from '../food/text'
import { AmountSheet } from './Amount'
import { BackGuard } from './BackGuard'
import { Block } from './Block'
import type { Photo } from './photo'
import {
  addPart, changePart, eaten, itemGrams, itemName, itemOfEntry, itemOfTyped, itemRows, type PlateItem, type PlatePart, plateRows,
  refine, reopen, resize, resizeTo, settle, stepFor, stepped, thickness, variantsFor,
} from './plateItems' // prettier-ignore
import styles from './scan.module.css'
import { words } from './text'

type Open =
  | { sheet: 'pick'; item: number | null; part: boolean }
  | { sheet: 'typed'; item: number | null; name: string }
  | { sheet: 'amount'; item: number }
  | { sheet: 'part'; item: number; part: number; cut: boolean }
  | { sheet: 'leave' }

interface Props {
  photo: Photo
  start: PlateItem[]
  /** Turns the AI on and sends the photo after all; null when that is not what is missing. */
  onAskAi: (() => void) | null
  /** Opens the food list at once. */
  pickNow: boolean
  onRetake: () => void
  onLogged: () => void
}

/** The dish, taken apart: every food and part with its grams and kcal, to correct and log. */
export function PlateStage({ photo, start, onAskAi, pickNow, onRetake, onLogged }: Props) {
  const t = useText(words)
  const language = useLanguage()
  const { inMeal, meals } = useText(names)
  const [items, setItems] = useState(start)
  const [share, setShare] = useState(1)
  const [meal, setMeal] = useState<MealSlot>(() => mealAt(new Date().getHours()))
  const [open, setOpen] = useState<Open | null>(pickNow ? { sheet: 'pick', item: null, part: false } : null)
  const [busy, setBusy] = useState(false)

  const change = (key: number, by: (item: PlateItem) => PlateItem) =>
    setItems((all) => all.map((item) => (item.key === key ? by(item) : item)))
  const withData = (use: (vn: VnFoodData) => void) =>
    void loadVnFood().then(use, () => notify(t.dataFailed, { bad: true }))
  const fill = (key: number, entry: FoodEntry) =>
    withData((vn) => change(key, (item) => resize(settle(item, entry, vn), item.scanned ? share : 1)))
  const pick = (entry: FoodEntry) => {
    if (open?.sheet !== 'pick') return
    const { item: key, part } = open
    setOpen(null)
    if (key === null) withData((vn) => setItems((all) => [...all, itemOfEntry(entry, vn)]))
    else if (part && entry.dish === null) change(key, (item) => addPart(item, entry))
    // A whole dish is no part of another one: it stands next to it.
    else if (part) withData((vn) => setItems((all) => all.flatMap((item) => (item.key === key ? [item, itemOfEntry(entry, vn)] : [item]))))
    else fill(key, entry)
  }
  const remove = (item: PlateItem) => {
    const index = items.indexOf(item)
    setItems((all) => all.filter((other) => other !== item))
    const back = () => setItems((all) => all.toSpliced(Math.min(index, all.length), 0, item))
    notify(t.removed(itemName(item, language)), { action: { label: t.undo, run: back } })
  }

  const rows = plateRows(items, language)
  const total = sumTotals(rows)
  const most = Math.max(...rows.map((row) => row.calories), 0)
  const doubts = items.filter((item) => item.doubt)
  const goBack = () => (items.length > 0 ? setOpen({ sheet: 'leave' }) : onRetake())

  const log = async () => {
    setBusy(true)
    const [first, ...more] = items.filter((item) => itemRows(item, language).length > 0).map((item) => itemName(item, language))
    const message = more.length > 0 ? t.loggedMore(first!, more.length, inMeal[meal]) : t.logged(first!, inMeal[meal])
    const done = await logFoods(dayKey(new Date()), rows.map((food) => ({ meal, food })), message, 'camera').catch((error: unknown) => {
      failed(error)
      return false
    })
    if (done) onLogged()
    else setBusy(false)
  }
  const main =
    items.length === 0
      ? { label: t.chooseFood, run: () => setOpen({ sheet: 'pick', item: null, part: false }) }
      : doubts.length > 0
        ? {
            label: t.settleFirst(doubts.length),
            run: () => document.getElementById(`plate-${doubts[0]!.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
          }
        : { label: t.log(inMeal[meal]), run: () => void log() }

  const opened = open && 'item' in open ? items.find((item) => item.key === open.item) : undefined
  const part = open?.sheet === 'part' ? opened?.parts.find((part) => part.key === open.part) : undefined
  const scanned = items.some((item) => item.scanned)

  return (
    <main className={styles.plate}>
      <BackGuard onBack={goBack} />
      <div className={styles.hero}>
        <img className={styles.photo} src={photo.url} alt={t.photo} width={photo.width} height={photo.height} />
        <IconButton className={`${styles.onPhoto} ${styles.close}`} label={t.retake} onClick={goBack}>
          <BackIcon />
        </IconButton>
      </div>

      <div className={styles.list}>
        <header className={styles.top}>
          <h1>{scanned ? t.found(items.length) : t.whatIsIt}</h1>
          <p>{scanned ? t.sourceShort : items.length > 0 ? t.sourceByHand : t.whatBody}</p>
          {onAskAi && items.length === 0 && <Note action={<Button onClick={onAskAi}>{t.turnOnSend}</Button>}>{t.aiOffPlate}</Note>}
        </header>
        {items.map((item) =>
          item.doubt ? (
            <Doubt
              key={item.key}
              item={item}
              onPick={(entry) => fill(item.key, entry)}
              onSearch={() => setOpen({ sheet: 'pick', item: item.key, part: false })}
              onTyped={() => setOpen({ sheet: 'typed', item: item.key, name: itemName(item, language) })}
              onRemove={() => remove(item)}
            />
          ) : (
            <Food
              key={item.key}
              item={item}
              most={most}
              onChange={(by) => change(item.key, by)}
              onAmount={() => setOpen({ sheet: 'amount', item: item.key })}
              onPart={(part) => setOpen({ sheet: 'part', item: item.key, part: part.key, cut: false })}
              onOther={() =>
                item.scanned && item.choices.length > 0
                  ? change(item.key, reopen)
                  : setOpen({ sheet: 'pick', item: item.key, part: false })
              }
              onAddPart={() => setOpen({ sheet: 'pick', item: item.key, part: true })}
              onRemove={() => remove(item)}
            />
          ),
        )}
        <div className={styles.more}>
          {items.length > 0 && (
            <Button onClick={() => setOpen({ sheet: 'pick', item: null, part: false })}>
              <PlusIcon />
              {t.addFood}
            </Button>
          )}
          <Button onClick={() => setOpen({ sheet: 'typed', item: null, name: '' })}>{t.byHand}</Button>
        </div>
        {scanned && (
          <Choice
            label={t.share}
            showLabel
            value={share}
            options={[
              { value: 0.5, label: t.shareHalf },
              { value: 1, label: t.shareAll },
              { value: 1.5, label: t.shareMore },
              { value: 2, label: t.shareDouble },
            ]}
            onChange={(next) => {
              setItems((all) => all.map((item) => (item.scanned ? resize(item, next / share) : item)))
              setShare(next)
            }}
          />
        )}
        {scanned && <p className={styles.source}>{t.source}</p>}
      </div>

      <footer className={styles.bar}>
        {items.length > 0 && (
          <p className={styles.sum} aria-live="polite">
            <span>
              <b>{rows.length > 0 ? formatNumber(total.calories) : '–'}</b> kcal
            </span>
            {rows.length > 0 && <small>{macroLine(t, total)}</small>}
          </p>
        )}
        <div className={styles.go}>
          <Button look="main" busy={busy} disabled={items.length > 0 && doubts.length === 0 && rows.length === 0} onClick={main.run}>
            {main.label}
          </Button>
          <label className={styles.meal}>
            <DownIcon />
            <select value={meal} aria-label={t.meal} onChange={(event) => setMeal(event.target.value as MealSlot)}>
              {dayOrder.map((slot) => (
                <option key={slot} value={slot}>
                  {meals[slot]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </footer>

      {open?.sheet === 'pick' && <FoodPicker onPick={pick} onClose={() => setOpen(null)} />}
      {open?.sheet === 'typed' && (
        <ManualSheet
          name={open.name}
          meal={meal}
          action={t.toPlate}
          onLog={async ([values]) => {
            const { item: key } = open
            setItems((all) =>
              key === null ? [...all, itemOfTyped(values!)] : all.map((item) => (item.key === key ? itemOfTyped(values!, item) : item)),
            )
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.sheet === 'amount' && opened?.entry && (
        <AmountSheet
          title={itemName(opened, language)}
          grams={itemGrams(opened)}
          counts={countsOf(opened.entry)}
          totals={sumTotals(itemRows(opened, language))}
          onGrams={(next) => change(opened.key, (item) => resizeTo(item, next))}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.sheet === 'part' && opened && part && (
        <PartSheet
          part={part}
          cut={open.cut}
          onCut={(cut) => setOpen({ ...open, cut })}
          onChange={(by) => change(opened.key, by)}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.sheet === 'leave' && (
        <Dialog
          title={t.leaveTitle}
          danger
          onClose={() => setOpen(null)}
          actions={
            <>
              <Button onClick={onRetake}>{t.leave}</Button>
              <Button look="main" onClick={() => setOpen(null)}>
                {t.stay}
              </Button>
            </>
          }
        >
          <p>{t.leaveBody}</p>
        </Dialog>
      )}
    </main>
  )
}

const macroLine = (t: (typeof words)['vi'], { carbs, protein, fat }: Totals) => t.macros(grams(carbs), grams(protein), grams(fat))

/** A row as tall as its block needs, never too small for a thumb. */
const rowHeight = (block: number) => Math.max(52, block + 32)

function Food({
  item,
  most,
  onChange,
  onAmount,
  onPart,
  onOther,
  onAddPart,
  onRemove,
}: {
  item: PlateItem
  /** The most kcal of any part on the plate: the tallest block. */
  most: number
  onChange: (by: (item: PlateItem) => PlateItem) => void
  onAmount: () => void
  onPart: (part: PlatePart) => void
  onOther: () => void
  onAddPart: () => void
  onRemove: () => void
}) {
  const t = useText(words)
  const language = useLanguage()
  const { entry } = item
  const name = itemName(item, language)
  const rows = itemRows(item, language)
  const totals = sumTotals(rows)
  const amount = itemGrams(item)
  const said = item.scanned && nameOf(item.scanned, language)
  const serving = entry && countsOf(entry)[0]!
  const step = stepFor(serving?.grams ?? 100)
  const isDish = entry !== null && entry.dish !== null
  const refinable = !isDish && item.parts[0] && variantsFor(item.parts[0])

  const notes = [
    said && said.toLowerCase() !== name.toLowerCase() && t.calledIt(said),
    item.typed && t.typedByYou,
    entry && !item.amountKnown && t.noAmount(serving!.name === 'phần' ? grams(amount) : `1 ${servingName(serving!.name, language)}`),
    item.amountKnown && language === 'vi' && item.scanned?.cue && entry && `${t.cue(item.scanned.cue).replace(/\.$/, '')}.`,
    entry?.basis === 'recipe' && t.estimate,
  ].filter(Boolean)

  const times = serving && serving.name !== 'phần' ? amount / serving.grams : 0
  const amountText = grams(amount)
  const stepper = entry && (
    <div className={styles.stepper}>
      <IconButton box label={t.less(name)} disabled={amount <= Math.min(step, 5)} onClick={() => onChange((item) => resizeTo(item, stepped(amount, step, -1)))}>
        <MinusIcon />
      </IconButton>
      <button type="button" aria-label={t.editAmount(name, amountText)} onClick={onAmount}>
        <b>{amountText}</b>
        {times >= 0.1 && <small>{t.about(formatNumber(times, Math.abs(times - Math.round(times)) < 0.05 ? 0 : 1), servingName(serving!.name, language))}</small>}
      </button>
      <IconButton box label={t.more(name)} disabled={amount >= 5000} onClick={() => onChange((item) => resizeTo(item, stepped(amount, step, 1)))}>
        <PlusIcon />
      </IconButton>
    </div>
  )

  return (
    <section id={`plate-${item.key}`} className={styles.item} aria-label={name}>
      <header>
        <h2>{name}</h2>
        <p>
          <b>{formatNumber(totals.calories)}</b> kcal
        </p>
      </header>
      {isDish ? (
        <>
          <Anatomy item={item} most={most} onPart={onPart} />
          {stepper}
        </>
      ) : (
        <div className={styles.single}>
          <Block food={rows[0] ?? { ...emptyFood, food_name: name }} height={thickness(totals.calories, most)} />
          {stepper ?? <p className={styles.typedAmount}>{item.typed?.grams ? grams(item.typed.grams) : ''}</p>}
        </div>
      )}
      {totals.carbs + totals.protein + totals.fat > 0 && <p className={styles.macroLine}>{macroLine(t, totals)}</p>}
      {notes.length > 0 && <p className={styles.notes}>{notes.join(' ')}</p>}
      <div className={styles.actions}>
        {item.typed && !item.scanned ? null : (
          <Button look="text" onClick={onOther}>
            {t.change}
          </Button>
        )}
        {isDish && (
          <Button look="text" onClick={onAddPart}>
            {t.addPart}
          </Button>
        )}
        {refinable && (
          <Button look="text" onClick={() => onPart(item.parts[0]!)}>
            {t.cut}
          </Button>
        )}
        <Button look="text" onClick={onRemove}>
          {t.remove}
        </Button>
      </div>
    </section>
  )
}

const emptyFood: FoodValues = { food_name: '', grams: null, calories: 0, protein: 0, carbs: 0, fat: 0 }

/** The dish comes apart: one block per part, the first part at the bottom like the stack of the day. */
function Anatomy({ item, most, onPart }: { item: PlateItem; most: number; onPart: (part: PlatePart) => void }) {
  const t = useText(words)
  const language = useLanguage()
  const layers = item.parts.toReversed().map((part) => {
    const amount = eaten(part)
    const { kcal: per100, protein, carbs, fat, nameVi } = part.component
    const values: FoodValues = { food_name: nameVi, grams: amount || null, calories: (per100 * amount) / 100, protein, carbs, fat }
    return { part, amount, values, height: thickness(values.calories, most) }
  })
  // Where each block stood while the dish was whole, seen from its own row.
  const closed = layers.reduce((sum, { height }) => sum + height, 0)
  const opened = layers.reduce((sum, { height }) => sum + rowHeight(height), 0)
  let [inStack, inRows] = [(opened - closed) / 2, 0]
  const offsets = layers.map(({ height }) => {
    const from = inStack + height / 2 - (inRows + rowHeight(height) / 2)
    inStack += height
    inRows += rowHeight(height)
    return from
  })
  return (
    <ul className={styles.anatomy}>
      {layers.map(({ part, amount, values, height }, index) => {
        const name = nameOf(part.component, language)
        return (
          <li key={part.key} className={part.off ? styles.off : ''} style={{ '--row': `${rowHeight(height)}px`, zIndex: layers.length - index } as CSSProperties}>
            <button type="button" aria-label={t.editAmount(name, part.off ? t.notEaten : `${grams(amount)}, ${kcal(values.calories)}`)} onClick={() => onPart(part)}>
              <Block food={values} height={height} from={offsets[index]!} order={layers.length - 1 - index} />
              <span>
                <b>{name}</b>
                <small>{part.off ? t.notEaten : grams(amount)}</small>
              </span>
              <span>{part.off ? '–' : formatNumber(values.calories)}</span>
              <NextIcon />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** One part: its grams, the cut of the meat, or not eaten at all. */
function PartSheet({
  part,
  cut,
  onCut,
  onChange,
  onClose,
}: {
  part: PlatePart
  cut: boolean
  onCut: (open: boolean) => void
  onChange: (by: (item: PlateItem) => PlateItem) => void
  onClose: () => void
}) {
  const t = useText(words)
  const language = useLanguage()
  const { component } = part
  const amount = eaten(part)
  const variants = variantsFor(part)
  const [start, setStart] = useState<FoodVariant>()
  const of = (per100: number) => (per100 * amount) / 100
  const openCut = () => {
    if (!variants) return
    void loadVnFood().then((vn) => {
      setStart(vn.variants[variants[0]].find((variant) => variant.key === variants[1]))
      onCut(true)
    }, () => notify(t.dataFailed, { bad: true }))
  }
  return (
    <>
      <AmountSheet
        title={nameOf(component, language)}
        grams={part.off ? 0 : part.grams}
        counts={component.unitGrams ? [{ name: component.unitNameVi ?? 'phần', grams: component.unitGrams }] : []}
        totals={{ calories: of(component.kcal), protein: of(component.protein), carbs: of(component.carbs), fat: of(component.fat) }}
        onGrams={(grams) => onChange((item) => changePart(item, part.key, { grams, off: false }))}
        onClose={onClose}
      >
        <div className={styles.answers}>
          {variants && (
            <Button wide onClick={openCut}>
              {t.cut}
            </Button>
          )}
          <Button
            wide
            onClick={() => {
              onChange((item) => changePart(item, part.key, { off: !part.off }))
              onClose()
            }}
          >
            {part.off ? t.unskip : t.skip}
          </Button>
        </div>
      </AmountSheet>
      {cut && variants && (
        <VariantPicker
          group={variants[0]}
          {...(start ? { start } : {})}
          onPick={(variant) => {
            onChange((item) => refine(item, part.key, variant))
            onCut(false)
          }}
          onClose={() => onCut(false)}
        />
      )}
    </>
  )
}

/** A food the list does not match for sure: the person says which it is. No total counts it before that. */
function Doubt({
  item,
  onPick,
  onSearch,
  onTyped,
  onRemove,
}: {
  item: PlateItem
  onPick: (entry: FoodEntry) => void
  onSearch: () => void
  onTyped: () => void
  onRemove: () => void
}) {
  const t = useText(words)
  const language = useLanguage()
  const unknown = item.doubt === 'none'
  const said = item.scanned ? nameOf(item.scanned, language) || item.scanned.nameVi : ''
  return (
    <section id={`plate-${item.key}`} className={`${styles.item} ${styles.doubt}`} aria-label={said}>
      <header>
        <h2>{said}</h2>
      </header>
      <p className={styles.ask}>
        {unknown ? (
          t.noNumbers
        ) : (
          <>
            <b>{t.whichOne}</b> {item.entry ? t.keepOrChange : t.whichOneBody}
          </>
        )}
      </p>
      {unknown && (
        <div className={styles.pair}>
          <Button look="main" onClick={onTyped}>
            {t.byHand}
          </Button>
          <Button onClick={onSearch}>{t.search}</Button>
        </div>
      )}
      {item.choices.length > 0 && (
        <>
          {unknown && <h3 className={styles.nearest}>{t.nearest}</h3>}
          <ul>
            {item.choices.map((entry) => {
              const amount = (item.scanned && amountInGrams(entry, item.scanned)) ?? countsOf(entry)[0]!.grams
              const values = foodRow(entry, amount, language)
              return (
                <li key={entry.id}>
                  <button type="button" className={food.row} onClick={() => onPick(entry)}>
                    <Slices foods={[values]} size={40} />
                    <span className={food.rowName}>
                      <b>{nameOf(entry, language)}</b>
                      <small>{grams(amount)}</small>
                    </span>
                    <span className={food.rowValue}>{kcal(values.calories)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <div className={styles.actions}>
        {!unknown && (
          <>
            <Button look="text" onClick={onSearch}>
              {t.searchOther}
            </Button>
            <Button look="text" onClick={onTyped}>
              {t.byHand}
            </Button>
          </>
        )}
        <Button look="text" onClick={onRemove}>
          {t.remove}
        </Button>
      </div>
    </section>
  )
}
