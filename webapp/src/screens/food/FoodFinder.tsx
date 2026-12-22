import { memo, type ReactNode, useDeferredValue, useEffect, useRef, useState } from 'react'
import { loadVnFood, useLoaded } from '../../app/foodData'
import { formatNumber, grams, kcal } from '../../app/format'
import { useLanguage } from '../../app/preferences'
import { useText } from '../../app/text'
import { type VariantGroup, variantGroups } from '../../engine/foodVariant'
import { type Language, nameOf, type VnFoodData } from '../../engine/vnFood'
import type { FoodEntry } from '../../food'
import { Slices } from '../../slices'
import { Button, IconButton, Loading, Note } from '../../ui/controls'
import { BackIcon, CloseIcon, SearchIcon } from '../../ui/icons'
import styles from './food.module.css'
import { useCounts, useFoodSearch, useShelf } from './foodSearch'
import { countsOf, dishParts, dishRows, foodRow } from './portions'
import { type FoundFood, variantEntry } from './search'
import { VariantPicker } from './VariantPicker'
import { names, servingName, words } from './text'
import { useKeyboardRoom } from '../../ui/useKeyboardRoom'

/** Search and shelves over the whole food list, for the inside of a tall sheet. */
export function FoodFinder({
  before,
  idle,
  onPick,
  onManual,
}: {
  /** Above the search field; hidden while the keyboard leaves little room. */
  before?: ReactNode
  /** Shown until something is typed, above the shelves. */
  idle?: ReactNode
  onPick: (food: FoodEntry) => void
  /** Offers to type in a food that is not in the list. */
  onManual?: (name: string) => void
}) {
  const t = useText(words)
  const [text, setText] = useState('')
  const query = useDeferredValue(text).trim()
  const [shelf, setShelf] = useState('')
  const [group, setGroup] = useState<VariantGroup | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const tight = useKeyboardRoom(top)
  const found = useFoodSearch(query)
  const vn = useLoaded(loadVnFood)

  // With a mouse there is no keyboard to cover the list.
  useEffect(() => {
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    top.current?.closest('.sheet-body')?.scrollTo({ top: 0 })
  }, [query, shelf])

  const pickFirst = () => {
    if (matchMedia('(pointer: coarse)').matches) input.current?.blur()
    else if (found.state === 'ready' && found.for === text.trim() && found.value.exact[0]) onPick(found.value.exact[0].entry)
  }
  const data = vn.state === 'ready' ? vn.value : null

  return (
    <>
      <div ref={top} className={styles.finderTop}>
        {before && !tight && <div className={styles.finderBefore}>{before}</div>}
        <div className={styles.find}>
          <SearchIcon />
          <input
            ref={input}
            value={text}
            aria-label={t.search}
            placeholder={t.search}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={80}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && !event.nativeEvent.isComposing && pickFirst()}
          />
          {text !== '' && (
            <IconButton
              label={t.clear}
              onClick={() => {
                setText('')
                input.current?.focus()
              }}
            >
              <CloseIcon />
            </IconButton>
          )}
        </div>
      </div>

      {query !== '' ? (
        found.state === 'loading' ? (
          <Loading label={t.searching} />
        ) : found.state === 'failed' ? (
          <ListFailed retry={found.retry} onManual={onManual && (() => onManual(query))} />
        ) : (
          <Results query={query} asked={found.for} {...found.value} vn={data} onSearch={setText} onPick={onPick} onManual={onManual} />
        )
      ) : shelf !== '' ? (
        <Shelf name={shelf} vn={data} onBack={() => setShelf('')} onPick={onPick} />
      ) : (
        <>
          {idle}
          {onManual && (
            <Button wide className={styles.manual} onClick={() => onManual('')}>
              {t.manual}
            </Button>
          )}
          {data && <Cuts onOpen={setGroup} />}
          <Shelves onOpen={setShelf} onManual={onManual && (() => onManual(''))} />
        </>
      )}
      {group && (
        <VariantPicker
          group={group}
          onClose={() => setGroup(null)}
          onPick={(variant) => {
            setGroup(null)
            onPick(variantEntry(variant))
          }}
        />
      )}
    </>
  )
}

function ListFailed({ retry, onManual }: { retry: () => void; onManual?: (() => void) | undefined }) {
  const t = useText(words)
  return (
    <div className={styles.failed}>
      <Note
        bad
        action={
          <div className={styles.actions}>
            <Button onClick={retry}>{t.retry}</Button>
            {onManual && <Button onClick={onManual}>{t.manual}</Button>}
          </div>
        }
      >
        {onManual ? t.listFailed : t.listFailedPick}
      </Note>
    </div>
  )
}

function Results({
  query,
  asked,
  exact,
  close,
  shorter,
  vn,
  onSearch,
  onPick,
  onManual,
}: {
  query: string
  /** What these results answer; may be a letter behind [query]. */
  asked: string
  exact: FoundFood[]
  close: FoundFood[]
  shorter: string[]
  onSearch: (text: string) => void
  vn: VnFoodData | null
  onPick: (food: FoodEntry) => void
  onManual?: ((name: string) => void) | undefined
}) {
  const t = useText(words)
  const count = exact.length
  return (
    <>
      <p className="sr" role="status">
        {count > 0 ? t.found(count) : t.none(asked)}
      </p>
      {count > 0 ? (
        <FoodRows foods={exact} vn={vn} onPick={onPick} />
      ) : (
        <div className={styles.none}>
          <h3>{t.none(asked)}</h3>
          <p className="dim">{onManual ? t.noneBody : t.noneBodyPick}</p>
          {onManual && (
            <Button look="main" wide onClick={() => onManual(query)}>
              {t.manualFor(query)}
            </Button>
          )}
          {shorter.length > 0 && (
            <div className={styles.chips}>
              {shorter.map((part) => (
                <button key={part} type="button" onClick={() => onSearch(part)}>
                  {t.searchFor(part)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {count >= 80 && <p className={styles.hint}>{t.foundMany(count)}</p>}
      {close.length > 0 && (
        <>
          <h3 className={styles.listTitle}>{count > 0 ? t.close : t.closeWarning}</h3>
          <FoodRows foods={close} vn={vn} onPick={onPick} />
        </>
      )}
      {count > 0 && onManual && (
        <Button wide className={styles.manual} onClick={() => onManual(query)}>
          {t.manualFor(query)}
        </Button>
      )}
    </>
  )
}

/** Enough for one screen, so a letter costs a slow phone little. */
const first = 12
const page = 24

/** Rows of the list; long lists grow as they are scrolled. */
function FoodRows({ foods, vn, onPick }: { foods: readonly FoundFood[]; vn: VnFoodData | null; onPick: (food: FoodEntry) => void }) {
  const language = useLanguage()
  const [shown, setShown] = useState(first)
  const [list, setList] = useState(foods)
  if (list !== foods) {
    setList(foods)
    setShown(first)
  }
  const end = useRef<HTMLLIElement>(null)
  const more = shown < foods.length
  useEffect(() => {
    if (!more || !end.current) return
    const watch = new IntersectionObserver(([entry]) => entry!.isIntersecting && setShown((n) => n + page), { rootMargin: '600px' })
    watch.observe(end.current)
    return () => watch.disconnect()
  }, [more, shown])
  return (
    <ul>
      {foods.slice(0, shown).map(({ entry, via }) => (
        <li key={entry.id}>
          <FoodRow entry={entry} via={via} vn={vn} language={language} onPick={onPick} />
        </li>
      ))}
      {more && <li ref={end} style={{ height: 1 }} />}
    </ul>
  )
}

const FoodRow = memo(function FoodRow({
  entry,
  via,
  vn,
  language,
  onPick,
}: {
  entry: FoodEntry
  via: string | null
  vn: VnFoodData | null
  language: Language
  onPick: (food: FoodEntry) => void
}) {
  const t = useText(words)
  const serving = countsOf(entry)[0]!
  const parts = vn && dishParts(entry, vn)
  const foods = parts ? dishRows(entry, parts, language) : [foodRow(entry, serving.grams, language)]
  const portion = serving.name === 'phần' && serving.grams === 100 ? grams(100) : `${servingName(serving.name, language)} ${/\d/.test(serving.name) ? `(${grams(serving.grams)})` : grams(serving.grams)}`
  return (
    <button type="button" className={styles.row} onClick={() => onPick(entry)}>
      <Slices foods={foods} size={40} />
      <span className={styles.rowName}>
        <b>{nameOf(entry, language)}</b>
        <small>
          {portion}
          {entry.basis === 'recipe' && `, ${t.estimate}`}
          {via && language === 'vi' && `, ${t.via(via)}`}
        </small>
        {parts && parts.length > 1 && <small className={styles.madeOf}>{parts.map((part) => nameOf(part.component, language)).join(', ')}</small>}
      </span>
      <span className={styles.rowValue}>{kcal((entry.kcal * serving.grams) / 100)}</span>
    </button>
  )
})

function Cuts({ onOpen }: { onOpen: (group: VariantGroup) => void }) {
  const t = useText(words)
  const { groups } = useText(names)
  return (
    <section>
      <h3 className={styles.listTitle}>{t.byCut}</h3>
      <div className={styles.chips}>
        {variantGroups.map((group) => (
          <button key={group} type="button" onClick={() => onOpen(group)}>
            {groups[group]}
          </button>
        ))}
      </div>
    </section>
  )
}

const shelfOrder = ['rice', 'noodle', 'soup', 'main', 'veg', 'bread', 'snack', 'dessert', 'drink', 'fruit', 'dairy', 'sauce']

function Shelves({ onOpen, onManual }: { onOpen: (shelf: string) => void; onManual?: (() => void) | undefined }) {
  const t = useText(words)
  const { shelfNames } = useText(names)
  const counts = useCounts()
  if (counts.state === 'loading') return <Loading label={t.searching} />
  if (counts.state === 'failed') return <ListFailed retry={counts.retry} onManual={onManual} />
  const total = Object.values(counts.value).reduce((sum, count) => sum + count, 0)
  return (
    <section>
      <h3 className={styles.listTitle}>{t.shelves(formatNumber(total))}</h3>
      <div className={styles.shelves}>
        {shelfOrder.map((shelf) => (
          <button key={shelf} type="button" onClick={() => onOpen(shelf)}>
            <span>{shelfNames[shelf]}</span>
            <small className="num">{formatNumber(counts.value[shelf] ?? 0)}</small>
          </button>
        ))}
      </div>
    </section>
  )
}

function Shelf({
  name,
  vn,
  onBack,
  onPick,
}: {
  name: string
  vn: VnFoodData | null
  onBack: () => void
  onPick: (food: FoodEntry) => void
}) {
  const t = useText(words)
  const { shelfNames } = useText(names)
  const shelf = useShelf(name)
  return (
    <>
      <div className={styles.shelfHead}>
        <IconButton label={t.backToShelves} onClick={onBack}>
          <BackIcon />
        </IconButton>
        <h3>{shelfNames[name]}</h3>
      </div>
      {shelf.state === 'loading' ? (
        <Loading label={t.searching} />
      ) : shelf.state === 'failed' ? (
        <ListFailed retry={shelf.retry} />
      ) : (
        <FoodRows foods={shelf.value} vn={vn} onPick={onPick} />
      )}
    </>
  )
}
