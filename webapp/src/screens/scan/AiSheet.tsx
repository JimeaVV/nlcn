import { useState } from 'react'
import { setPreference, usePreference } from '../../app/preferences'
import { useText } from '../../app/text'
import { Button, TextField } from '../../ui/controls'
import { Sheet } from '../../ui/overlays'
import { consentVersion } from './relay'
import styles from './scan.module.css'
import { words } from './text'

interface Props {
  /** A photo waits to be sent as soon as this is settled. */
  sending: boolean
  /** The relay refused the code that is stored. */
  refused: boolean
  onReady: () => void
  onByHand: () => void
  onClose: () => void
}

/** Asks for what AI scans still need: the consent, the invite code, or both. */
export function AiSheet({ sending, refused, onReady, onByHand, onClose }: Props) {
  const t = useText(words)
  const stored = usePreference('online_invite_code')
  const agreed = usePreference('online_consent') >= consentVersion
  const [needsCode] = useState(refused || stored.trim() === '')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  const accept = () => {
    if (needsCode) {
      if (code.trim() === '') return setError(t.codeError)
      if (!setPreference('online_invite_code', code.trim())) return setError(t.codeNotKept)
      // The limit was that of the old code.
      setPreference('online_quota_until_haiku', 0)
    }
    setPreference('online_consent', consentVersion)
    setPreference('online_recognition', true)
    onReady()
  }
  return (
    <Sheet
      title={agreed && refused ? t.codeTitle : t.aiTitle}
      onClose={onClose}
      foot={
        <div className={styles.answers}>
          <Button look="main" wide onClick={accept}>
            {sending ? (agreed ? t.saveSend : t.agreeSend) : t.agree}
          </Button>
          {sending && (
            <Button wide onClick={onByHand}>
              {t.notNow}
            </Button>
          )}
        </div>
      }
    >
      <form
        className={styles.consent}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          accept()
        }}
      >
        {!(agreed && refused) && (
          <>
            <p>{t.consent}</p>
            <p className="dim">{t.consentMore}</p>
          </>
        )}
        {needsCode && (
          <TextField
            label={t.code}
            note={t.codeNote}
            error={error}
            value={code}
            maxLength={100}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            onChange={(value) => {
              setCode(value)
              setError(null)
            }}
          />
        )}
      </form>
    </Sheet>
  )
}
