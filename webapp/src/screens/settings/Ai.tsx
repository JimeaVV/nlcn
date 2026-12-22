import { type FormEvent, useState } from 'react'
import { models } from '../../../../assets/models/online_classes.json'
import { usePreference } from '../../app/preferences'
import { useText } from '../../app/text'
import { Button, Switch, TextField } from '../../ui/controls'
import { CheckIcon } from '../../ui/icons'
import { Dialog, Explain, notify } from '../../ui/overlays'
import { consentVersion, currentPause } from '../scan/relay'
import { checkInviteCode, type CodeCheck, codeEnding } from './inviteCode'
import { set } from './Look'
import styles from './settings.module.css'
import { words } from './text'

const model = models.haiku

export function Ai() {
  const t = useText(words)
  const code = usePreference('online_invite_code').trim()
  const enabled = usePreference('online_recognition')
  const consent = usePreference('online_consent')
  const until = usePreference('online_quota_until_haiku')
  const [asking, setAsking] = useState(false)
  const [checked, setChecked] = useState<CodeCheck | null>(null)
  const on = code !== '' && enabled && consent >= consentVersion
  const pause = code === '' ? null : currentPause(Date.now(), until)

  const turnOn = () => (consent >= consentVersion ? set('online_recognition', true) : setAsking(true))
  const remove = () => {
    const before = { code, enabled }
    set('online_recognition', false)
    set('online_invite_code', '')
    setChecked(null)
    notify(t.codeRemoved, {
      action: {
        label: t.undo,
        run: () => {
          set('online_invite_code', before.code)
          set('online_recognition', before.enabled)
        },
      },
    })
  }
  return (
    <section className="band" aria-label={t.ai}>
      <h2 className="band-title">
        {t.ai}
        <Explain title={t.ai}>
          {t.aiInfo(model.name, model.measured).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Explain>
      </h2>
      <Switch label={t.aiSwitch} checked={on} disabled={code === ''} onChange={(value) => (value ? turnOn() : set('online_recognition', false))} />
      <p className={styles.under}>{code === '' ? t.aiNeedsCode : on ? t.aiOn : t.aiOff}</p>
      {on && pause && <p className={styles.aside}>{t.aiPaused(new Date(pause.until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }))}</p>}
      {code === '' ? (
        <CodeForm
          onSaved={(result) => {
            setChecked(result)
            turnOn()
          }}
        />
      ) : (
        <div className={styles.code}>
          <CheckIcon />
          <p>
            <b>{t.codeSaved}</b>
            <small>{checked === 'accepted' ? t.codeAccepted : checked === 'unknown' ? t.codeUnknown : t.codeSavedAs(codeEnding(code) && `…${codeEnding(code)}`)}</small>
          </p>
          <Button onClick={remove}>{t.removeCode}</Button>
        </div>
      )}
      {asking && (
        <Dialog
          title={t.consentTitle}
          onClose={() => setAsking(false)}
          actions={
            <>
              <Button onClick={() => setAsking(false)}>{t.cancel}</Button>
              <Button
                look="main"
                onClick={() => {
                  set('online_consent', consentVersion)
                  set('online_recognition', true)
                  setAsking(false)
                }}
              >
                {t.consentYes}
              </Button>
            </>
          }
        >
          {t.consent.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Dialog>
      )}
    </section>
  )
}

function CodeForm({ onSaved }: { onSaved: (result: CodeCheck) => void }) {
  const t = useText(words)
  const [text, setText] = useState('')
  const [shown, setShown] = useState(false)
  const [refused, setRefused] = useState(false)
  const [busy, setBusy] = useState(false)
  const save = async (event: FormEvent) => {
    event.preventDefault()
    const code = text.trim()
    if (code === '' || busy) return
    setBusy(true)
    const result = await checkInviteCode(code)
    setBusy(false)
    if (result === 'refused') return setRefused(true)
    // A pause belongs to the code that ran out.
    set('online_quota_until_haiku', 0)
    if (!set('online_invite_code', code)) return
    onSaved(result)
  }
  return (
    <form className={styles.codeForm} onSubmit={save}>
      <TextField
        label={t.code}
        note={t.codeNote}
        error={refused ? t.codeRefused : null}
        className={shown ? undefined : styles.masked}
        // Not a password field: browsers would offer to keep it as one.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        maxLength={200}
        value={text}
        onChange={(value) => {
          setText(value)
          setRefused(false)
        }}
      />
      <Button aria-label={shown ? t.hideCode : t.showCode} aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? t.hide : t.show}
      </Button>
      <Button type="submit" look="main" busy={busy} disabled={text.trim() === ''}>
        {t.saveCode}
      </Button>
    </form>
  )
}
