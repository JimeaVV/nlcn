import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { leave } from '../../app/nav'
import { useText } from '../../app/text'
import { Button, IconButton, Loading } from '../../ui/controls'
import { CloseIcon, EditIcon, PhotoIcon, ScanIcon, TorchIcon } from '../../ui/icons'
import { notify } from '../../ui/overlays'
import { useCamera } from './useCamera'
import { type Photo, photoOfFile, photoOfVideo } from './photo'
import styles from './scan.module.css'
import { words } from './text'

interface Props {
  /** False while something else covers the camera. */
  on: boolean
  /** One line above the shutter: a tip, or how the AI is doing. */
  line: ReactNode
  onPhoto: (photo: Photo) => void
  onByHand: () => void
}

/** The viewfinder. The photo is exactly what it shows, so it needs no frame. */
export function CameraStage({ on, line, onPhoto, onByHand }: Props) {
  const t = useText(words)
  const video = useRef<HTMLVideoElement>(null)
  const camera = useCamera(video, on)
  const [busy, setBusy] = useState(false)
  const [ring, setRing] = useState<{ x: number; y: number; id: number } | null>(null)
  const live = camera.state === 'live'
  const trouble = camera.state === 'live' || camera.state === 'starting' ? null : camera.state

  const here = useRef(false)
  useEffect(() => {
    here.current = true
    return () => void (here.current = false)
  }, [])

  const take = async (photo: () => Promise<Photo>, problem: string) => {
    setBusy(true)
    try {
      const taken = await photo()
      // Left while a big photo was being read: it must not be sent.
      if (here.current) onPhoto(taken)
      else URL.revokeObjectURL(taken.url)
    } catch (error) {
      if (!here.current) return
      console.warn(error)
      notify(problem, { bad: true })
      void video.current?.play().catch(() => {})
      setBusy(false)
    }
  }
  const shoot = () => {
    const picture = photoOfVideo(video.current!)
    // Holds the picture still until the page shows the photo itself.
    video.current!.pause()
    void take(() => picture, t.shotFailed)
  }
  const pickFile = (file: File | undefined) => {
    if (file) void take(() => photoOfFile(file), t.badPhoto)
  }
  const focusOn = (event: PointerEvent<HTMLElement>) => {
    if (!camera.focus) return
    const box = event.currentTarget.getBoundingClientRect()
    const [x, y] = [event.clientX - box.left, event.clientY - box.top]
    camera.focus(x / box.width, y / box.height)
    setRing((old) => ({ x, y, id: (old?.id ?? 0) + 1 }))
  }

  return (
    <main className={styles.stage}>
      <h1 className="sr">{t.title}</h1>
      <div className={styles.view} onPointerUp={focusOn}>
        <video ref={video} className={live ? '' : styles.dark} playsInline muted autoPlay disablePictureInPicture aria-hidden="true" />
        {ring && <i key={ring.id} className={styles.ring} style={{ left: ring.x, top: ring.y }} />}
        {(busy || camera.state === 'starting') && !trouble && (
          <div className={styles.wait}>
            <Loading label={busy ? t.reading : t.opening} />
            <p aria-hidden="true">{busy ? t.reading : t.opening}</p>
          </div>
        )}
        {trouble && (
          <div className={styles.noCamera} role="status">
            <h2>{t.cameras[trouble].title}</h2>
            <p>{t.cameras[trouble].body}</p>
            {busy && <Loading label={t.reading} />}
          </div>
        )}
      </div>
      <IconButton className={`${styles.onPhoto} ${styles.close}`} label={t.close} onClick={() => leave()}>
        <CloseIcon />
      </IconButton>
      {live && camera.torch !== null && (
        <IconButton
          className={`${styles.onPhoto} ${styles.torch}`}
          label={camera.torch ? t.torchOff : t.torchOn}
          aria-pressed={camera.torch}
          onClick={() => camera.setTorch(!camera.torch)}
        >
          <TorchIcon />
        </IconButton>
      )}

      <div className={styles.tray}>
        <div className={styles.line}>{line}</div>
        {trouble ? (
          <div className={styles.choices}>
            {/* The phone's own camera app works without the page's permission. */}
            {matchMedia('(pointer: coarse)').matches ? (
              <>
                <PhotoInput camera look="hot" disabled={busy} onFile={pickFile}>
                  {t.nativeCamera}
                </PhotoInput>
                <PhotoInput look="quiet" disabled={busy} onFile={pickFile}>
                  {t.gallery}
                </PhotoInput>
              </>
            ) : (
              <PhotoInput look="hot" disabled={busy} onFile={pickFile}>
                {t.pickPhoto}
              </PhotoInput>
            )}
            <Button onClick={onByHand}>{t.byHand}</Button>
            {trouble !== 'insecure' && (
              <Button look="text" onClick={camera.retry}>
                {t.retryCamera}
              </Button>
            )}
          </div>
        ) : (
          <div className={styles.shoot}>
            <PhotoInput disabled={busy} onFile={pickFile}>
              <PhotoIcon />
              <span>{t.gallery}</span>
            </PhotoInput>
            <button type="button" className={styles.shutter} disabled={!live || busy} onClick={shoot}>
              <ScanIcon />
              <span>{t.shutter}</span>
            </button>
            <button type="button" className={styles.side} disabled={busy} onClick={onByHand}>
              <EditIcon />
              <span>{t.byHand}</span>
            </button>
          </div>
        )}
      </div>
    </main>
  )
}

/** A button that opens the photo library, or the phone's camera app. */
function PhotoInput({
  camera = false,
  look,
  disabled,
  onFile,
  children,
}: {
  camera?: boolean
  look?: 'hot' | 'quiet'
  disabled: boolean
  onFile: (file: File | undefined) => void
  children: ReactNode
}) {
  return (
    <label className={look ? `btn ${look}` : styles.side}>
      {children}
      <input
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        className="sr"
        disabled={disabled}
        onChange={(event) => {
          onFile(event.target.files?.[0])
          // The same photo can be chosen again.
          event.target.value = ''
        }}
      />
    </label>
  )
}
