import { useSyncExternalStore } from 'react'
import type { Draft } from './form'

// Unsaved edits of the profile. Outside the component, so that a restore in
// Settings can drop them, and in sessionStorage, so that a reload does not.

const key = 'macrorunner.profile_draft'
const none: Draft = {}
const listeners = new Set<() => void>()

let draft: Draft = read()

function read(): Draft {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    return typeof value === 'object' && value !== null ? value : none
  } catch {
    return none
  }
}

export function setDraft(next: Draft) {
  draft = Object.keys(next).length === 0 ? none : next
  try {
    if (draft === none) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, JSON.stringify(draft))
  } catch {
    // Kept in memory only.
  }
  for (const listener of listeners) listener()
}

export const clearDraft = () => setDraft(none)
export const currentDraft = () => draft

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useDraft = () => useSyncExternalStore(subscribe, currentDraft)
