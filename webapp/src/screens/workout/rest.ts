import { useEffect, useState } from 'react'
import { currentPage } from '../../app/nav'
import { defineText, textNow } from '../../app/text'
import { notify } from '../../ui/overlays'
import { localValue } from './local'
import { readRest, shifted, usualRest } from './restTime'

export const words = defineText({
  vi: { done: 'Hết giờ nghỉ, vào hiệp tiếp!' },
  en: { done: 'Rest is over, next set!' },
})

export const rest = localValue('macrorunner.rest', (stored) => readRest(stored, Date.now()))

let timer: ReturnType<typeof setTimeout> | undefined
let lock: WakeLockSentinel | undefined

/** Rings on time on any screen of the app; a phone that slept rings when it wakes. */
function schedule() {
  clearTimeout(timer)
  const value = rest.get()
  if (!value || value.rang) return void lock?.release().catch(() => {})
  timer = setTimeout(ring, Math.max(0, value.endsAt - Date.now()))
}
function ring() {
  const value = rest.get()
  if (!value || value.rang) return
  if (value.endsAt > Date.now()) return schedule()
  rest.set({ ...value, rang: true })
  void lock?.release().catch(() => {})
  navigator.vibrate?.([250, 120, 250])
  if (currentPage() !== 'workout') notify(textNow(words).done)
}

export function startRest(exercise: string, seconds = usualRest) {
  rest.set({ exercise, endsAt: Date.now() + seconds * 1000, seconds, rang: false })
  schedule()
  // The screen stays on, so that the end can be felt.
  navigator.wakeLock?.request('screen').then(
    (sentinel) => {
      void lock?.release().catch(() => {})
      lock = sentinel
      if (rest.get()?.rang !== false) void sentinel.release().catch(() => {})
    },
    () => {},
  )
}
export function shiftRest(by: number) {
  const value = rest.get()
  if (!value) return
  rest.set(shifted(value, by, Date.now()))
  schedule()
}
export function stopRest() {
  rest.set(null)
  schedule()
}

schedule()
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && schedule())

/** The time, often enough for a clock that shows seconds. */
export function useNow(running: boolean): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    if (!running) return
    const interval = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [running])
  return now
}
