import { type ReactNode, type RefObject, type PointerEvent, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useOverlay } from '../app/nav'
import { defineText, textNow, useText } from '../app/text'
import { Button, IconButton } from './controls'
import { CloseIcon, InfoIcon } from './icons'
import { useKeyboardRoom } from './useKeyboardRoom'

const words = defineText({
  vi: { close: 'Đóng', cancel: 'Huỷ', ok: 'Đã hiểu', failed: 'Không làm được. Thử lại nhé.', explain: (about: string) => `Giải thích: ${about}` },
  en: { close: 'Close', cancel: 'Cancel', ok: 'Got it', failed: 'That did not work. Try again.', explain: (about: string) => `Explain: ${about}` },
})

const focusable = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]'

/** Keeps the keyboard inside, stops the page behind from scrolling, gives focus back. */
function useModal(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    // What it said belongs to the page behind, and it would lie on the fields.
    clearNotice()
    const before = document.activeElement
    const element = box.current!
    // Not the first field: on a phone that would open the keyboard at once.
    if (!element.contains(document.activeElement)) element.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const all = [...element.querySelectorAll<HTMLElement>(focusable)].filter((item) => item.offsetParent !== null)
      const edge = event.shiftKey ? all[0] : all.at(-1)
      if (document.activeElement === edge || document.activeElement === element) {
        if (document.activeElement === element && !event.shiftKey) return
        event.preventDefault()
        ;(event.shiftKey ? all.at(-1) : all[0])?.focus()
      }
    }
    element.addEventListener('keydown', onKey)
    openModals += 1
    document.documentElement.style.overflow = 'hidden'
    return () => {
      element.removeEventListener('keydown', onKey)
      openModals -= 1
      if (openModals === 0) document.documentElement.style.overflow = ''
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [box])
}
let openModals = 0

/**
 * A panel over the page: from the bottom on phones, at the side on wide
 * screens. Render it only while open. The back button, Escape, a tap outside
 * and dragging the head down all call onClose.
 */
export function Sheet({
  title,
  onClose,
  tall = false,
  foot,
  children,
}: {
  title: string
  onClose: () => void
  /** Full height from the start, for lists that filter while typing. */
  tall?: boolean
  /** Stays in view under the scrolling part. */
  foot?: ReactNode
  children: ReactNode
}) {
  const t = useText(words)
  const box = useRef<HTMLElement>(null)
  const drag = useRef<{ y: number; time: number } | null>(null)
  useOverlay(onClose)
  useModal(box)
  useKeyboardRoom(box)

  const move = (event: PointerEvent) => {
    if (drag.current) box.current!.style.translate = `0 ${Math.max(0, event.clientY - drag.current.y)}px`
  }
  const release = (event: PointerEvent) => {
    if (!drag.current) return
    const far = event.clientY - drag.current.y
    const speed = far / Math.max(1, event.timeStamp - drag.current.time)
    drag.current = null
    if (event.type === 'pointerup' && (far > 120 || (far > 24 && speed > 0.6))) onClose()
    else box.current!.style.translate = ''
  }
  return createPortal(
    <>
      <div className="veil" onClick={onClose} />
      <section ref={box} className={`sheet ${tall ? 'tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header
          className="sheet-head"
          onPointerDown={(event) => {
            if (innerWidth >= 700 || (event.target as Element).closest('button')) return
            drag.current = { y: event.clientY, time: event.timeStamp }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <h2>{title}</h2>
          <IconButton label={t.close} onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </header>
        <div className="sheet-body">{children}</div>
        {foot && <footer className="sheet-foot">{foot}</footer>}
      </section>
    </>,
    document.body,
  )
}

/** A question or a short explanation that has to be answered first. */
export function Dialog({
  title,
  onClose,
  danger = false,
  actions,
  children,
}: {
  title: string
  onClose: () => void
  danger?: boolean
  actions: ReactNode
  children?: ReactNode
}) {
  const box = useRef<HTMLElement>(null)
  useOverlay(onClose)
  useModal(box)
  return createPortal(
    <>
      <div className="veil over" onClick={onClose} />
      <section ref={box} className={`dialog ${danger ? 'danger' : ''}`} role="alertdialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <h2>{title}</h2>
        {children}
        <div className="dialog-actions">{actions}</div>
      </section>
    </>,
    document.body,
  )
}

/** Asks before something that cannot be undone. Stays open, busy, until onConfirm is done. */
export function ConfirmDialog({
  title,
  confirm,
  onConfirm,
  onClose,
  children,
}: {
  title: string
  confirm: string
  onConfirm: () => Promise<unknown> | void
  onClose: () => void
  children?: ReactNode
}) {
  const t = useText(words)
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await onConfirm()
      onClose()
    } catch (error) {
      console.error(error)
      notify(textNow(words).failed, { bad: true })
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={title}
      onClose={onClose}
      danger
      actions={
        <>
          <Button onClick={onClose}>{t.cancel}</Button>
          <Button look="main" busy={busy} onClick={run}>
            {confirm}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  )
}

/** The small "how is this worked out" button next to a title. */
export function Explain({ title, children }: { title: string; children: ReactNode }) {
  const t = useText(words)
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton label={t.explain(title)} onClick={() => setOpen(true)}>
        <InfoIcon />
      </IconButton>
      {open && (
        <Dialog
          title={title}
          onClose={() => setOpen(false)}
          actions={
            <Button look="main" onClick={() => setOpen(false)}>
              {t.ok}
            </Button>
          }
        >
          {children}
        </Dialog>
      )}
    </>
  )
}

interface Notice {
  text: string
  bad: boolean
  action?: { label: string; run: () => void } | undefined
  id: number
}
let show: (notice: Notice | null) => void = () => {}
let count = 0

/** One short message at the bottom; a newer one replaces it. */
export const notify = (text: string, options: { bad?: boolean; action?: { label: string; run: () => void } } = {}) =>
  show({ text, bad: options.bad ?? false, action: options.action, id: ++count })

export const clearNotice = () => show(null)

export function Notices() {
  const [notice, setNotice] = useState<Notice | null>(null)
  useEffect(() => {
    show = setNotice
    return () => {
      show = () => {}
    }
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), notice.action ? 6000 : 4000)
    return () => clearTimeout(timer)
  }, [notice])
  return createPortal(
    <div role="status" aria-live="polite">
      {notice && (
        <div key={notice.id} className={`toast ${notice.bad ? 'bad' : ''}`}>
          <span>{notice.text}</span>
          {notice.action && (
            <button
              type="button"
              onClick={() => {
                notice.action!.run()
                setNotice(null)
              }}
            >
              {notice.action.label}
            </button>
          )}
        </div>
      )}
    </div>,
    document.body,
  )
}
