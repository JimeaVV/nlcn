import { type RefObject, useEffect, useState } from 'react'

/** Why there is no picture: refused, no camera at all, used by another app, or a page without HTTPS. */
export type NoCamera = 'denied' | 'none' | 'busy' | 'insecure'
export type CameraState = 'starting' | 'live' | NoCamera

export function whyNoCamera(error: unknown): NoCamera {
  const name = error instanceof Error || error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy'
  return 'none'
}

// Not in TypeScript's list yet: they exist only on phones.
interface Extras {
  torch?: boolean
  focusMode?: string[]
}
type PhoneSettings = MediaTrackConstraintSet & { torch?: boolean; focusMode?: string; pointsOfInterest?: { x: number; y: number }[] }
const apply = (track: MediaStreamTrack, settings: PhoneSettings) => track.applyConstraints({ advanced: [settings] })

export interface Camera {
  state: CameraState
  /** Null when this camera has no lamp. */
  torch: boolean | null
  setTorch: (on: boolean) => void
  /** Focuses on a point (0 to 1 of the picture); null when it cannot. */
  focus: ((x: number, y: number) => void) | null
  retry: () => void
}

/**
 * The camera on the back, shown in [video] while [on]. It stops whenever the
 * page is hidden, and starts again when the page is back: iPhones end the
 * track in the background, and nobody wants a camera running in a pocket.
 */
export function useCamera(video: RefObject<HTMLVideoElement | null>, on: boolean): Camera {
  const [state, setState] = useState<CameraState>('starting')
  const [track, setTrack] = useState<MediaStreamTrack | null>(null)
  const [torch, setTorch] = useState<boolean | null>(null)
  const [canFocus, setCanFocus] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!on) return
    const element = video.current!
    let stream: MediaStream | null = null
    let asking = false
    let gone = false
    let startedAt = 0

    const stop = () => {
      const tracks = stream?.getTracks() ?? []
      for (const one of tracks) {
        one.onended = null
        one.stop()
      }
      // A later run of this effect may already show its own stream.
      if (element.srcObject === stream) element.srcObject = null
      setTrack((shown) => (shown && tracks.includes(shown) ? null : shown))
      stream = null
    }
    const start = async () => {
      if (asking || stream || document.hidden) return
      if (!navigator.mediaDevices?.getUserMedia) {
        setState(isSecureContext ? 'none' : 'insecure')
        return
      }
      asking = true
      setState('starting')
      try {
        const got = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        })
        stream = got
        if (gone || document.hidden) return stop()
        const main = got.getVideoTracks()[0]!
        main.onended = () => {
          const lasted = Date.now() - startedAt
          stop()
          // Taken away at once: another app wants it more.
          if (lasted < 2000) setState('busy')
          else void start()
        }
        startedAt = Date.now()
        element.srcObject = got
        await element.play().catch(() => {})
        if (gone || stream !== got) return
        const can = (main.getCapabilities?.() ?? {}) as Extras
        setTorch(can.torch ? false : null)
        setCanFocus(can.focusMode?.includes('single-shot') ?? false)
        setTrack(main)
        setState('live')
      } catch (error) {
        if (gone) return
        stop()
        setState(whyNoCamera(error))
      } finally {
        asking = false
      }
    }
    const onVisible = () => {
      if (document.hidden) stop()
      else void start()
    }
    void start()
    document.addEventListener('visibilitychange', onVisible)
    addEventListener('pagehide', stop)
    addEventListener('pageshow', onVisible)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', onVisible)
      removeEventListener('pagehide', stop)
      removeEventListener('pageshow', onVisible)
      stop()
    }
  }, [video, on, attempt])

  return {
    state,
    torch: track ? torch : null,
    setTorch: (next) => {
      if (track) apply(track, { torch: next }).then(() => setTorch(next), () => setTorch(null))
    },
    focus:
      track && canFocus
        ? (x, y) => void apply(track, { pointsOfInterest: [{ x, y }], focusMode: 'single-shot' }).catch(() => {})
        : null,
    retry: () => setAttempt((n) => n + 1),
  }
}
