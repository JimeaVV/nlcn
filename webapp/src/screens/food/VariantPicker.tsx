import { useState } from 'react'
import { loadVnFood, useLoaded } from '../../app/foodData'
import { formatNumber, grams } from '../../app/format'
import { useLanguage } from '../../app/preferences'
import { useText } from '../../app/text'
import { readVariant, writeVariant } from '../../data/preferences'
import type { FoodVariant, VariantGroup } from '../../engine/foodVariant'
import { Button, Loading, Note } from '../../ui/controls'
import { Sheet } from '../../ui/overlays'
import styles from './food.module.css'
import { names, words } from './text'

interface Props {
  group: VariantGroup
  /** The variant shown first. */
  start?: FoodVariant
  onPick: (variant: FoodVariant) => void
  onClose: () => void
}

/** Cut, skin and way of cooking for chicken, pork, beef, egg, fish, starch. */
export function VariantPicker(props: Props) {
  const t = useText(words)
  const { groups } = useText(names)
  const vn = useLoaded(loadVnFood)
  if (vn.state === 'ready') return <Picker {...props} variants={vn.value.variants[props.group]} />
  return (
    <Sheet title={t.variantTitle(groups[props.group])} onClose={props.onClose}>
      {vn.state === 'loading' ? (
        <Loading label={t.loading} />
      ) : (
        <Note bad action={<Button onClick={vn.retry}>{t.retry}</Button>}>
          {t.listFailedPick}
        </Note>
      )}
    </Sheet>
  )
}

const unique = <T, Key>(items: readonly T[], key: (item: T) => Key) => [...new Map(items.map((item) => [key(item), item])).values()]

/** After another cut or skin: the same cooking if there is one, else the first. */
export function settle(variants: readonly FoodVariant[], wanted: Pick<FoodVariant, 'part' | 'skin' | 'style'>): FoodVariant {
  const cut = variants.filter((variant) => variant.part === wanted.part)
  const skinned = cut.filter((variant) => variant.skin === wanted.skin)
  const pool = skinned.length > 0 ? skinned : cut
  return pool.find((variant) => variant.style === wanted.style) ?? pool[0]!
}

function Picker({ group, start, onPick, onClose, variants }: Props & { variants: readonly FoodVariant[] }) {
  const t = useText(words)
  const { groups } = useText(names)
  const vi = useLanguage() === 'vi'
  const [chosen, setChosen] = useState(() => {
    const byKey = (key: string | null | undefined) => variants.find((variant) => variant.key === key)
    // Raw comes first in the table, but few people log raw meat.
    return byKey(start?.key) ?? byKey(readVariant(group)) ?? variants.find((variant) => variant.style !== 'song') ?? variants[0]!
  })
  const parts = unique(variants, (variant) => variant.part)
  const cut = variants.filter((variant) => variant.part === chosen.part)
  const skins = unique(cut.filter((variant) => variant.skin !== ''), (variant) => variant.skin)
  const styleList = unique(variants, (variant) => variant.style)
  const available = new Set(cut.filter((variant) => variant.skin === chosen.skin).map((variant) => variant.style))
  const macro = (value: number) => grams(value, 1)
  return (
    <Sheet
      title={t.variantTitle(groups[group])}
      onClose={onClose}
      foot={
        <div className={styles.confirm}>
          <p>
            <b>{formatNumber(chosen.kcal)}</b> kcal
            <small>{t.per100g}</small>
          </p>
          <Button
            look="main"
            onClick={() => {
              writeVariant(group, chosen.key)
              onPick(chosen)
            }}
          >
            {t.choose}
          </Button>
        </div>
      }
    >
      <div className={styles.picker}>
        <Chips
          label={t.part}
          options={parts.map((variant) => ({ value: variant.part, label: vi ? variant.partVi : variant.partEn }))}
          value={chosen.part}
          onChange={(part) => setChosen(settle(variants, { ...chosen, part }))}
        />
        {skins.length > 0 && (
          <Chips
            label={t.skin}
            options={skins.map(({ skin }) => ({ value: skin, label: skin === 'bo_da' ? t.skinOff : t.skinOn }))}
            value={chosen.skin}
            onChange={(skin) => setChosen(settle(variants, { ...chosen, skin }))}
          />
        )}
        {(styleList.length > 1 || styleList[0]!.style !== 'chin') && (
          <Chips
            label={t.style}
            options={styleList.map((variant) => ({
              value: variant.style,
              label: vi ? variant.styleVi : variant.styleEn,
              disabled: !available.has(variant.style),
            }))}
            value={chosen.style}
            onChange={(style) => setChosen(settle(variants, { ...chosen, style }))}
          />
        )}
        <p className="dim num">
          {t.per100g}: {t.carbs} {macro(chosen.carbs)}, {t.proteinName.toLowerCase()} {macro(chosen.protein)}, {t.fat.toLowerCase()}{' '}
          {macro(chosen.fat)}. {t.measured}
        </p>
      </div>
    </Sheet>
  )
}

function Chips<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: Value; label: string; disabled?: boolean }[]
  value: Value
  onChange: (value: Value) => void
}) {
  return (
    <div role="radiogroup" aria-label={label}>
      <h3 className={styles.listTitle}>{label}</h3>
      <div className={styles.chips}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
