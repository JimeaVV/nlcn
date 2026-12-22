import { useEffect, useMemo, useRef, useState } from 'react'
import { formatNumber, kcal } from '../../app/format'
import { currentPage, navigate } from '../../app/nav'
import { useLanguage } from '../../app/preferences'
import { database, keepStorage, useRows, useToday } from '../../app/store'
import { textNow, useText } from '../../app/text'
import { getProfile, saveProfile } from '../../data/diary'
import { calculateNutritionTargets } from '../../engine/nutritionTargets'
import type { UserProfile } from '../../engine/profile'
import { Button } from '../../ui/controls'
import { notify } from '../../ui/overlays'
import { BodyForm } from './BodyForm'
import { clearDraft, currentDraft, setDraft, useDraft } from './draft'
import { changes, type Draft, readForm, sample, toForm } from './form'
import { Hero, type Valid } from './Hero'
import { Measured } from './Measured'
import styles from './profile.module.css'
import { words } from './text'
import { useAboveKeyboard, useWide } from './useScreen'
import { Weight } from './Weight'

const targetOf = (profile: UserProfile): number | null => {
  try {
    return calculateNutritionTargets(profile).target_calories
  } catch {
    return null
  }
}

export default function Profile() {
  const t = useText(words)
  const language = useLanguage()
  const rows = useRows()
  const today = useToday()
  const wide = useWide()
  const saved = useMemo(() => getProfile(rows), [rows])
  const base = useMemo(() => toForm(saved ?? sample, language), [saved, language])
  const draft = useDraft()
  const form = useMemo(() => ({ ...base, ...draft }), [base, draft])
  const reading = useMemo(() => readForm(form), [form])
  const dirty = Object.keys(changes(base, draft)).length > 0
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  const valid = useMemo<Valid | null>(
    () => (reading.profile && reading.targets ? { profile: reading.profile, targets: reading.targets } : null),
    [reading],
  )
  const [shown, setShown] = useState(valid)
  if (valid && valid !== shown) setShown(valid)

  const edit = (change: Draft) => setDraft({ ...currentDraft(), ...change })
  const discard = () => {
    clearDraft()
    setTried(false)
  }
  const save = async () => {
    setTried(true)
    if (!valid) {
      const wrong = Object.keys(reading.issues)[0]
      const place = document.getElementById(wrong ? `profile-${wrong}` : 'profile-age')
      if (wrong) place?.focus()
      place?.scrollIntoView({ block: 'center' })
      return
    }
    setBusy(true)
    try {
      await saveProfile(database(), valid.profile)
      keepStorage()
      discard()
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      if (!saved) scrollTo({ top: 0 })
      notify(textNow(words).savedTarget(kcal(valid.targets.target_calories)))
    } catch (error) {
      console.error(error)
      notify(textNow(words).failed, { bad: true })
    } finally {
      setBusy(false)
    }
  }
  useReminder(dirty)

  const weight = <Weight key="weight" rows={rows} today={today} hasProfile={saved !== null} onChanged={dropTypedWeight} />
  const body = (
    <form
      key="body"
      className={styles.body}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <BodyForm form={form} savedWeight={saved?.weight ?? null} targets={reading.targets} showErrors={tried} onChange={edit} />
      {/* Lets Enter save from any field. */}
      <button type="submit" hidden={dirty || saved !== null} className="btn main wide">
        {t.saveProfile}
      </button>
    </form>
  )
  const side = (
    <div key="side" className={styles.side}>
      {weight}
      {saved && reading.targets && (
        <Measured
          rows={rows}
          today={today}
          targets={reading.targets}
          pending={dirty}
          onAccept={(calories) => edit({ customCalories: true, calories: String(calories) })}
        />
      )}
    </div>
  )
  const savedTarget = saved ? targetOf(saved) : null
  return (
    <div className={`${styles.page} ${dirty ? styles.withBar : ''}`}>
      <Hero shown={shown} reading={reading} saved={saved ? (savedTarget ?? 0) : null} dirty={dirty} height={wide ? 300 : 190} />
      {/* Someone new fills in the form first; later the weigh-in is what people come for. */}
      {saved ? [side, body] : [body, side]}
      {dirty && (
        <SaveBar
          from={savedTarget}
          to={reading.targets?.target_calories ?? null}
          busy={busy}
          onDiscard={discard}
          onSave={() => void save()}
        />
      )}
    </div>
  )
}

/** A weigh-in was logged, changed or deleted: the form shows that one, other edits stay. */
function dropTypedWeight() {
  const { weight: _, ...rest } = currentDraft()
  setDraft(rest)
}

/** Edits survive leaving the page; this says so, once, when leaving. */
function useReminder(dirty: boolean) {
  const unsaved = useRef(dirty)
  useEffect(() => {
    unsaved.current = dirty
  }, [dirty])
  useEffect(
    () => () => {
      const page = currentPage()
      if (!unsaved.current || page === 'profile' || page === 'scan' || page === 'opening') return
      const t = textNow(words)
      notify(t.left, { action: { label: t.open, run: () => navigate('profile') } })
    },
    [],
  )
}

/** What saving would do to the target, in reach of the thumb and above the keyboard. */
function SaveBar({
  from,
  to,
  busy,
  onDiscard,
  onSave,
}: {
  from: number | null
  to: number | null
  busy: boolean
  onDiscard: () => void
  onSave: () => void
}) {
  const t = useText(words)
  const bar = useAboveKeyboard()
  // Notices stand above the bar (profile.module.css).
  useEffect(() => {
    document.body.dataset['saveBar'] = ''
    return () => void delete document.body.dataset['saveBar']
  }, [])
  const moved = from !== null && to !== null && Math.round(from) !== Math.round(to)
  return (
    <div ref={bar} className={styles.bar} role="group" aria-label={t.unsaved}>
      <p>
        <small>{t.unsaved}</small>
        <b>
          {moved && (
            <>
              <s>{formatNumber(from)}</s>{' '}
            </>
          )}
          {to === null ? '–' : formatNumber(to)}
          <span> kcal</span>
        </b>
      </p>
      <Button look="text" aria-label={t.discardLabel} onClick={onDiscard}>
        {t.discard}
      </Button>
      <Button look="main" busy={busy} onClick={onSave}>
        {t.saveProfile}
      </Button>
    </div>
  )
}
