import { type VariantGroup, variantGroups } from '../engine/foodVariant'

// The same localStorage entries as the Flutter web build ("flutter." + key,
// JSON), so people keep their language, invite code and consent.

export const styles = ['cyberpunk', 'minimalLight', 'forest', 'sunset'] as const
export const motions = ['auto', 'full', 'less'] as const

export interface Preferences {
  selected_app_language: 'vi' | 'en'
  /** The colours; the names are the Flutter build's. */
  selected_app_style: (typeof styles)[number]
  /** New in this app: auto follows the system setting. */
  motion: (typeof motions)[number]
  /** The switch for AI scans. */
  online_recognition: boolean
  /** The version of the consent text agreed to. */
  online_consent: number
  /** Leaves the browser only in the x-invite-code header of /api/scan. */
  online_invite_code: string
  /** Epoch milliseconds; no scan is sent before it. */
  online_quota_until_haiku: number
}

const defaults: Preferences = {
  selected_app_language: 'vi',
  selected_app_style: 'cyberpunk',
  motion: 'auto',
  online_recognition: false,
  online_consent: 0,
  online_invite_code: '',
  online_quota_until_haiku: 0,
}

const choices: { [Key in keyof Preferences]?: readonly Preferences[Key][] } = {
  selected_app_language: ['vi', 'en'],
  selected_app_style: styles,
  motion: motions,
}

export function readPreference<Key extends keyof Preferences>(key: Key): Preferences[Key] {
  const value = read(key)
  if (typeof value !== typeof defaults[key]) return defaults[key]
  if (choices[key]?.includes(value as Preferences[Key]) === false) return defaults[key]
  return value as Preferences[Key]
}

export const writePreference = <Key extends keyof Preferences>(key: Key, value: Preferences[Key]) => write(key, value)

/** The last variant picked in a food group, "part|skin|style". */
export function readVariant(group: VariantGroup): string | null {
  const value = variantGroups.includes(group) ? read(`food_variant_${group}`) : null
  return typeof value === 'string' ? value : null
}

export const writeVariant = (group: VariantGroup, key: string) => write(`food_variant_${group}`, key)

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(`flutter.${key}`) ?? 'null')
  } catch {
    return null
  }
}

/** False when the browser refuses to store anything. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(`flutter.${key}`, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
