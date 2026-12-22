import { useSyncExternalStore } from 'react'
import { type Preferences, readPreference, writePreference } from '../data/preferences'
import type { Language } from '../engine/vnFood'

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setPreference<Key extends keyof Preferences>(key: Key, value: Preferences[Key]): boolean {
  const saved = writePreference(key, value)
  applyPreferences()
  for (const listener of listeners) listener()
  return saved
}

export const usePreference = <Key extends keyof Preferences>(key: Key): Preferences[Key] =>
  useSyncExternalStore(subscribe, () => readPreference(key))

export const currentLanguage = (): Language => readPreference('selected_app_language')
export const useLanguage = () => usePreference('selected_app_language')

const lessMotion = matchMedia('(prefers-reduced-motion: reduce)')

/** True when things should appear in place instead of moving. */
export const isCalm = () => {
  const motion = readPreference('motion')
  return motion === 'auto' ? lessMotion.matches : motion === 'less'
}

export const useCalm = () =>
  useSyncExternalStore((listener) => {
    lessMotion.addEventListener('change', listener)
    const stop = subscribe(listener)
    return () => {
      lessMotion.removeEventListener('change', listener)
      stop()
    }
  }, isCalm)

/** Puts language, colours and motion on <html>, where the CSS reads them. */
export function applyPreferences() {
  const root = document.documentElement
  root.lang = currentLanguage()
  root.dataset['theme'] = readPreference('selected_app_style')
  root.dataset['motion'] = isCalm() ? 'less' : 'full'
  const bar = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')
  if (bar) bar.content = getComputedStyle(root).getPropertyValue('--bg').trim()
}
lessMotion.addEventListener('change', applyPreferences)
