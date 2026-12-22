import { type ReactNode, useState } from 'react'
import { formatNumber, grams as inGrams, inputNumber, parseDecimal } from '../../app/format'
import { useLanguage } from '../../app/preferences'
import { useText } from '../../app/text'
import type { Totals } from '../../engine/macroSplit'
import type { Serving } from '../../food'
import food from '../food/food.module.css'
import { servingName, words as foodWords } from '../food/text'
import { Button, IconButton } from '../../ui/controls'
import { MinusIcon, PlusIcon } from '../../ui/icons'
import { Sheet } from '../../ui/overlays'
import { maxGrams, stepFor, stepped } from './plateItems'
import { words } from './text'

/** Servings people split; eggs and slices are counted whole or in halves too. */
const steps = (serving: Serving) => (serving.grams >= 150 ? 0.25 : 0.5)

/** How much of a food or of one part; the plate changes along while typing. */
export function AmountSheet({
  title,
  grams,
  counts,
  totals,
  onGrams,
  onClose,
  children,
}: {
  title: string
  grams: number
  counts: readonly Serving[]
  totals: Totals
  onGrams: (grams: number) => void
  onClose: () => void
  children?: ReactNode
}) {
  const t = useText(words)
  const f = useText(foodWords)
  const language = useLanguage()
  // In servings when it is a round number of them, else in grams.
  const [unit, setUnit] = useState<number | 'g'>(() => {
    const share = grams / (counts[0]?.grams ?? 1)
    return counts[0] && share > 0 && Math.abs(share * 4 - Math.round(share * 4)) < 0.01 ? 0 : 'g'
  })
  const size = unit === 'g' ? 1 : counts[unit]!.grams
  const [typing, setTyping] = useState<string | null>(null)
  const text = typing ?? inputNumber(unit === 'g' ? Math.round(grams * 10) / 10 : grams / size)

  const typed = typing === null ? grams / size : (parseDecimal(typing) ?? 0)
  const valid = typed > 0 && typed * size <= maxGrams
  const change = (direction: 1 | -1) => {
    const step = unit === 'g' ? stepFor(counts[0]?.grams ?? 100) : steps(counts[unit]!)
    setTyping(null)
    onGrams(Math.min(maxGrams, stepped(typed, step, direction) * size))
  }
  return (
    <Sheet
      title={title}
      onClose={onClose}
      foot={
        <div className={food.confirm}>
          <p aria-live="polite">
            <b>{formatNumber(totals.calories)}</b> kcal
          </p>
          <Button look="main" disabled={!valid} onClick={onClose}>
            {t.done}
          </Button>
        </div>
      }
    >
      <div className={food.amount}>
        <div className={food.stepper}>
          <IconButton box label={f.less} disabled={grams <= 1} onClick={() => change(-1)}>
            <MinusIcon />
          </IconButton>
          <input
            value={text}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            aria-label={f.amount}
            aria-invalid={!valid}
            maxLength={7}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              setTyping(event.target.value)
              const next = parseDecimal(event.target.value)
              if (next !== null && next > 0 && next * size <= maxGrams) onGrams(next * size)
            }}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
          <IconButton box label={f.more} disabled={grams >= maxGrams} onClick={() => change(1)}>
            <PlusIcon />
          </IconButton>
        </div>
        {!valid && (
          <p className="field-error" role="alert">
            {f.amountError}
          </p>
        )}
        {counts.length > 0 ? (
          <div className={food.chips} role="radiogroup" aria-label={f.unit}>
            {counts.map((serving, index) => (
              <button
                key={serving.name}
                type="button"
                role="radio"
                aria-checked={unit === index}
                onClick={() => {
                  setUnit(index)
                  setTyping(null)
                }}
              >
                {servingName(serving.name, language)} <small>{inGrams(serving.grams)}</small>
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={unit === 'g'}
              onClick={() => {
                setUnit('g')
                setTyping(null)
              }}
            >
              {f.gram}
            </button>
          </div>
        ) : (
          <p className={food.unit}>{f.gram}</p>
        )}
        {children}
      </div>
    </Sheet>
  )
}
