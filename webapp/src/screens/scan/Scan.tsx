import { useCallback, useEffect, useRef, useState } from 'react'
import { loadVnFood } from '../../app/foodData'
import { leave } from '../../app/nav'
import { setPreference, usePreference } from '../../app/preferences'
import { database, useToday } from '../../app/store'
import { useText } from '../../app/text'
import { loadFoodIndex, resolveScan, type ScannedFood } from '../../food'
import { clearNotice } from '../../ui/overlays'
import { AddFoodSheet } from '../food/AddFood'
import { AiSheet } from './AiSheet'
import { CameraStage } from './Camera'
import { LookStage, type Problem, useNow, whenText } from './Look'
import type { Photo } from './photo'
import { type PlateItem, plateOf } from './plateItems'
import { PlateStage } from './Plate'
import { aiState, askRelay, currentPause, readAiState, ScanProblem } from './relay'
import styles from './scan.module.css'
import { words } from './text'

type Stage =
  | { name: 'camera' }
  | { name: 'look'; photo: Photo; step: 'still' | 'asking' | 'looking'; since: number; problem: Problem | null }
  | { name: 'plate'; photo: Photo; items: PlateItem[]; pickNow: boolean }
  | { name: 'left' }

export default function Scan() {
  const today = useToday()
  const [stage, setStage] = useState<Stage>({ name: 'camera' })
  /** The sheet that asks for the code and the consent; `refused` when the relay said no. */
  const [gate, setGate] = useState<{ refused: boolean } | null>(null)
  const [typing, setTyping] = useState(false)
  const asking = useRef<AbortController | null>(null)
  /** The paid answer of the photo on screen, kept when only the food list failed to load. */
  const answer = useRef<ScannedFood[] | null>(null)
  const photos = useRef(new Set<string>())

  const stopAsking = () => {
    asking.current?.abort()
    asking.current = null
  }
  const forgetPhotos = () => {
    for (const url of photos.current) URL.revokeObjectURL(url)
    photos.current.clear()
  }
  useEffect(() => {
    clearNotice()
    return () => {
      stopAsking()
      forgetPhotos()
    }
  }, [])

  const toCamera = () => {
    stopAsking()
    answer.current = null
    setGate(null)
    setStage({ name: 'camera' })
    // The last stage still shows the photo during this render.
    setTimeout(forgetPhotos)
  }
  const pickByHand = (photo: Photo, pickNow: boolean) => {
    stopAsking()
    setGate(null)
    setStage({ name: 'plate', photo, items: [], pickNow })
  }

  const ask = async (photo: Photo) => {
    stopAsking()
    const { signal } = (asking.current = new AbortController())
    const show = (step: 'asking' | 'looking', problem: Problem | null = null) => {
      if (!signal.aborted) setStage({ name: 'look', photo, step, since, problem })
    }
    const since = Date.now()
    try {
      if (!answer.current) {
        show('asking')
        // Downloads while Claude looks; a failure shows up below.
        void loadVnFood().then(loadFoodIndex).catch(() => {})
        answer.current = await askRelay({ image: photo.base64, signal })
      }
      if (answer.current.length === 0) {
        answer.current = null
        return show('asking', { kind: 'empty', until: null })
      }
      show('looking')
      const foods = answer.current
      const vn = await loadVnFood()
      const items = plateOf(resolveScan(await loadFoodIndex(vn), vn, foods), vn)
      if (!signal.aborted) setStage({ name: 'plate', photo, items, pickNow: false })
    } catch (error) {
      if (signal.aborted) return
      if (error instanceof ScanProblem) return show('asking', { kind: error.kind, until: error.until })
      show('looking', { kind: 'data', until: null })
    }
  }

  const onPhoto = (photo: Photo) => {
    photos.current.add(photo.url)
    answer.current = null
    const ai = readAiState()
    if (ai === 'off') return pickByHand(photo, false)
    setStage({ name: 'look', photo, step: 'still', since: Date.now(), problem: null })
    if (ai === 'on') void ask(photo)
    else setGate({ refused: false })
  }

  const loggedBefore = useRef(0)
  const photo = stage.name === 'look' || stage.name === 'plate' ? stage.photo : null
  const finish = useCallback(() => {
    setStage({ name: 'left' })
    leave()
  }, [])

  return (
    <>
      {stage.name === 'camera' && (
        <CameraStage
          on={!gate && !typing}
          line={<AiLine onTurnOn={() => setGate({ refused: false })} />}
          onPhoto={onPhoto}
          onByHand={() => {
            loggedBefore.current = database().rows.food_log.length
            setTyping(true)
          }}
        />
      )}
      {stage.name === 'look' && (
        <LookStage
          {...stage}
          onBack={() => {
            // The first Back only stops waiting: the photo stays.
            if (stage.step === 'still' || stage.problem) return toCamera()
            stopAsking()
            setStage({ ...stage, problem: { kind: 'stopped', until: null } })
          }}
          onAgain={() => void ask(stage.photo)}
          onCode={() => setGate({ refused: stage.problem?.kind === 'invite' })}
          onRetake={toCamera}
          onByHand={() => pickByHand(stage.photo, true)}
        />
      )}
      {stage.name === 'plate' && (
        <PlateStage
          photo={stage.photo}
          start={stage.items}
          pickNow={stage.pickNow}
          onAskAi={readAiState() === 'off' ? () => (setPreference('online_recognition', true), void ask(stage.photo)) : null}
          onRetake={toCamera}
          onLogged={finish}
        />
      )}
      {stage.name === 'left' && <main className={styles.stage} />}

      {gate && (
        <AiSheet
          sending={photo !== null}
          refused={gate.refused}
          onReady={() => {
            setGate(null)
            if (photo) void ask(photo)
          }}
          onByHand={() => photo && pickByHand(photo, true)}
          onClose={() => {
            setGate(null)
            // The photo is kept, with every way on offered.
            if (stage.name === 'look' && !stage.problem) setStage({ ...stage, problem: { kind: 'unsent', until: null } })
          }}
        />
      )}
      {typing && (
        <AddFoodSheet
          day={today}
          onClose={() => {
            setTyping(false)
            if (database().rows.food_log.length > loggedBefore.current) finish()
          }}
        />
      )}
    </>
  )
}

/** The line above the shutter: a tip, or why the AI will not name the next photo. */
function AiLine({ onTurnOn }: { onTurnOn: () => void }) {
  const t = useText(words)
  const now = useNow()
  const [code, consent, enabled] = [usePreference('online_invite_code'), usePreference('online_consent'), usePreference('online_recognition')]
  const pause = currentPause(now, usePreference('online_quota_until_haiku'))
  const ai = aiState(code, consent, enabled)
  if (ai === 'on') return pause ? t.aiPaused(whenText(pause.until, now, t)) : t.hint
  return (
    <>
      {ai === 'off' ? t.aiOff : t.aiMissing}{' '}
      <button type="button" onClick={() => (ai === 'off' ? setPreference('online_recognition', true) : onTurnOn())}>
        {t.turnOn}
      </button>
    </>
  )
}
