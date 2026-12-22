import { type CSSProperties, useSyncExternalStore } from 'react'
import { formatNumber } from '../../app/format'
import { setPreference, usePreference } from '../../app/preferences'
import { useRows } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { getProfile } from '../../data/diary'
import { motions, type Preferences, styles as themes } from '../../data/preferences'
import { estimateMacroTargets } from '../../engine/macroSplit'
import { calculateNutritionTargets } from '../../engine/nutritionTargets'
import { sample } from '../profile/form'
import { Choice } from '../../ui/controls'
import { notify } from '../../ui/overlays'
import styles from './settings.module.css'
import { words } from './text'

export function set<Key extends keyof Preferences>(key: Key, value: Preferences[Key]) {
  const kept = setPreference(key, value)
  if (!kept) notify(textNow(words).notStored, { bad: true })
  return kept
}

export function Look() {
  const t = useText(words)
  const language = usePreference('selected_app_language')
  const theme = usePreference('selected_app_style')
  const motion = usePreference('motion')
  const less = useSystemCalm()
  return (
    <section className="band" aria-label={t.look}>
      <h2 className="band-title">{t.look}</h2>
      <Choice
        label={t.language}
        value={language}
        options={[
          { value: 'vi', label: 'Tiếng Việt' },
          { value: 'en', label: 'English' },
        ]}
        onChange={(value) => set('selected_app_language', value)}
      />
      <div className={styles.themes} role="radiogroup" aria-label={t.colours}>
        {themes.map((name) => (
          <label key={name}>
            <input type="radio" name="theme" className="sr" checked={theme === name} onChange={() => set('selected_app_style', name)} />
            <ThemePreview theme={name} />
            <b>{t.styles[name][0]}</b>
            <small>{t.styles[name][1]}</small>
          </label>
        ))}
      </div>
      <Choice
        label={t.motion}
        showLabel
        value={motion}
        options={motions.map((value) => ({ value, label: t.motions[value] }))}
        onChange={(value) => set('motion', value)}
      />
      <p className={styles.under} role="status">
        {t.motionWhy[motion](less)}
      </p>
    </section>
  )
}

const system = matchMedia('(prefers-reduced-motion: reduce)')
const useSystemCalm = () =>
  useSyncExternalStore(
    (listener) => {
      system.addEventListener('change', listener)
      return () => system.removeEventListener('change', listener)
    },
    () => system.matches,
  )

/** The person's own target in the colours of a theme, taken from the style sheet itself. */
function ThemePreview({ theme }: { theme: string }) {
  const t = useText(words)
  const rows = useRows()
  let targets
  try {
    targets = calculateNutritionTargets(getProfile(rows) ?? sample)
  } catch {
    targets = calculateNutritionTargets(sample)
  }
  const macros = estimateMacroTargets(targets.target_calories, targets.protein_target)
  return (
    <span className={styles.preview} style={coloursOf(theme) as CSSProperties} aria-hidden="true">
      <span>
        <small>{t.previewLabel}</small>
        <strong>{formatNumber(targets.target_calories)}</strong>
        <i />
      </span>
      <span className={styles.stack}>
        <i style={{ flexGrow: macros.fat * 9, background: 'var(--fat)' }} />
        <i style={{ flexGrow: macros.protein * 4, background: 'var(--protein)' }} />
        <i style={{ flexGrow: macros.carbs * 4, background: 'var(--carbs)' }} />
      </span>
    </span>
  )
}

const found = new Map<string, Record<string, string>>()

/** The custom properties of base.css for one theme: the default ones, then its own. */
function coloursOf(theme: string): Record<string, string> {
  const known = found.get(theme)
  if (known) return known
  const colours: Record<string, string> = {}
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      continue // From an extension.
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSStyleRule)) continue
      const of = rule.selectorText === ':root' ? '' : /^:root\[data-theme=["']?(\w+)["']?\]$/.exec(rule.selectorText)?.[1]
      if (of !== '' && of !== theme) continue
      for (const name of rule.style) if (name.startsWith('--') && !name.startsWith('--safe')) colours[name] = rule.style.getPropertyValue(name)
    }
  }
  // The development server swaps style sheets while you look.
  if (import.meta.env.PROD) found.set(theme, colours)
  return colours
}
